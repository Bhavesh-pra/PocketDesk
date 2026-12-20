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

    const candidates = await semanticSearch(question, req.userId, 20);
    const topChunks = await rerankChunks(question, candidates);

    const budget = Number(process.env.CHAT_CONTEXT_CHARS) || 8000;
    let documentContext = "";
    const sources = [];
    for (const chunk of topChunks) {
      const part = [chunk.sourceType, chunk.sourceName, chunk.text].join("\n") + "\n\n";
      if (documentContext.length + part.length <= budget) {
        documentContext += part;
        sources.push({ sourceId: chunk.sourceId, chunkIndex: chunk.chunkIndex, sourceName: chunk.sourceName });
      }
    }

    let conversation = null;
    let historyText = "";
    let pdfContext = "";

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
      // Resolve current attachments from storage so deleted text cannot reappear.
      const docs = await Promise.all(
        ["pdf", "note"].map((name) =>
          require("../models/" + name)
            .findOne({ sessionId, userId: req.userId, "chunks.0": { $exists: true } })
            .sort({ _id: -1 })
            .select({ "chunks.text": 1 })
            .lean()
        )
      );
      for (const doc of docs) {
        for (const chunk of doc?.chunks || []) {
          if (pdfContext.length + chunk.text.length >= 4000) break;
          pdfContext += chunk.text + "\n";
        }
      }
    }

    const finalContext = `
Use the following information to answer the user's question.

Previous Conversation:
${historyText}

Recent Uploaded Document:
${pdfContext}

Relevant Document Context:
${documentContext}
`;

    const isStream = req.query.stream !== "false";
    const aiResponse = await askAI(finalContext, question, isStream);

    if (!isStream) {
      return res.json({ answer: aiResponse, sources });
    }

    res.setHeader("Content-Type", "text/plain");
    res.setHeader("Transfer-Encoding", "chunked");

    if (res.flushHeaders) res.flushHeaders();

    let fullAnswer = "";

    for await (const chunk of aiResponse) {
      const token = chunk?.choices?.[0]?.delta?.content || chunk?.choices?.[0]?.message?.content || "";

      if (res.destroyed) return;
      if (token) {
        fullAnswer += token;
        res.write(token);
      }
    }

    if (!fullAnswer || !fullAnswer.trim()) {
      const fallback = "Sorry, I couldn't generate a proper answer. Please try rephrasing.";
      fullAnswer = fallback;
      res.write(fallback);
    }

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
        { role: "AI", content: fullAnswer }
      );

      conversation.updatedAt = new Date();
      await conversation.save();
    }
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
