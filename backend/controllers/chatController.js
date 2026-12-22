const { resolveModel } = require("../services/chatModels");
const { recentPassages, buildEvidence, citedAnswer } = require("../services/citations");
const { askAI } = require("../services/aiService");
const { semanticSearch } = require("../services/searchService");
const { rerankChunks } = require("../services/rerankService");
const Conversation = require("../models/conversation");

const errorResponse = (res, status, message) => {
  return res.status(status).json({ error: message });
};

const askQuestion = async (req, res) => {
  try {
    const { question, sessionId } = req.body;

    if (!question || (sessionId && typeof sessionId !== "string")) {
      return errorResponse(res, 400, "Question required");
    }

    const model = resolveModel(req.body.model);
    if (!model) return errorResponse(res, 400, "Model unavailable. Choose another model.");
    const candidates = await semanticSearch(question, req.userId, 20);
    const topChunks = await rerankChunks(question, candidates);

    const evidence = buildEvidence(await recentPassages(sessionId, req.userId), topChunks);
    let conversation = null;
    let historyText = "";
    if (sessionId) {
      conversation = await Conversation.findOne({
        sessionId,
        userId: req.userId,
      });

      if (conversation) {
        historyText = conversation.messages
          .slice(-6)
          .map((m) => `${m.role}: ${m.content}`)
          .join("\n")
          .slice(-(Number(process.env.CHAT_HISTORY_CHARS) || 4000));
      }
    }

    const finalContext = `
Previous conversation (not evidence, old citation numbers do not apply):
${historyText.replace(/\[S\d+\]/gi, "")}

Current source passages:
${evidence.context || "No sources available."}
`;
    const isStream = req.query.stream !== "false";
    const aiResponse = await askAI(finalContext, question, isStream, model, true);

    if (!isStream) {
      const { content, sources } = citedAnswer(aiResponse, evidence.sources);
      return res.json({ answer: content, sources, model });
    }

    const structured = req.query.format === "ndjson";
    res.setHeader("Content-Type", structured ? "application/x-ndjson" : "text/plain");
    res.setHeader("Cache-Control", "private, no-store");
    const write = token => res.write(structured ? JSON.stringify({ token }) + "\n" : token);
    res.setHeader("Transfer-Encoding", "chunked");

    if (res.flushHeaders) res.flushHeaders();

    let fullAnswer = "";

    for await (const chunk of aiResponse) {
      const token = chunk?.choices?.[0]?.delta?.content || chunk?.choices?.[0]?.message?.content || "";

      if (res.destroyed) return;
      if (token) {
        fullAnswer += token;
        write(token);
      }
    }

    if (!fullAnswer || !fullAnswer.trim()) {
      const fallback = "Sorry, I couldn't generate a proper answer. Please try rephrasing.";
      fullAnswer = fallback;
      write(fallback);
    }

    const result = { ...citedAnswer(fullAnswer, evidence.sources), model };
    if (sessionId) {
      if (!conversation) {
        conversation = new Conversation({
          userId: req.userId,
          sessionId,
          messages: [],
        });
      }

      conversation.messages.push(
        { role: "User", content: question },
        { role: "AI", ...result }
      );

      conversation.updatedAt = new Date();
      await conversation.save();
    }
    if (structured) res.write(JSON.stringify({ result }) + "\n");
    res.end();
  } catch (err) {
    console.error("Chat generation or persistence failed");
    if (res.headersSent) return res.destroy();
    errorResponse(res, 500, "AI Error");
  }
};

const getConversationHistory = async (req, res) => {
  try {
    const conversation = await Conversation.findOne({
      sessionId: req.params.sessionId,
      userId: req.userId,
    });

    if (!conversation) {
      return res.json([]);
    }

    res.json(conversation.messages);
  } catch (err) {
    console.error(
      JSON.stringify({ event: "request.failed", requestId: req.requestId, type: err?.name })
    );
    errorResponse(res, 500, "History fetch error");
  }
};

const deleteChat = async (req, res) => {
  try {
    await Conversation.deleteOne({
      sessionId: req.params.sessionId,
      userId: req.userId,
    });

    res.json({ message: "Chat deleted" });
  } catch (err) {
    console.error(
      JSON.stringify({ event: "request.failed", requestId: req.requestId, type: err?.name })
    );
    errorResponse(res, 500, "Delete failed");
  }
};

const getChatList = async (req, res) => {
  try {
    const conversations = await Conversation.find({
      userId: req.userId,
    })
      .select({ sessionId: 1, messages: { $slice: 1 } })
      .sort({ updatedAt: -1 });

    const formatted = conversations.map((c) => ({
      sessionId: c.sessionId,
      title: c.messages?.find((m) => m.role === "User")?.content?.substring(0, 40) || "New Chat",
    }));

    res.json(formatted);
  } catch (err) {
    console.error(
      JSON.stringify({ event: "request.failed", requestId: req.requestId, type: err?.name })
    );
    errorResponse(res, 500, "Chat list error");
  }
};

module.exports = {
  askQuestion,
  getConversationHistory,
  getChatList,
  deleteChat,
};
