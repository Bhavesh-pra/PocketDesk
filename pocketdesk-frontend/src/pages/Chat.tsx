import { useState, useRef, useEffect, useContext } from "react";
import { useParams } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { RefreshCw, Mic, Volume2, Square } from "lucide-react";
import { AuthContext } from "../context/auth";
import { waitForJob, uploadError } from "../services/jobs";
import OcrMode from "../components/OcrMode";
import API, { API_BASE_URL, getAccessToken, renewToken } from "../services/api";

import { readAnswer, type Answer } from "../services/chatStream";
import Sources from "../components/Sources";
import { useVoice } from "../components/useVoice";

interface Message extends Answer {
  role: "User" | "AI";
  image?: string;
}

import DocumentActions from "../components/DocumentActions";
import AnswerActions from "../components/AnswerActions";
import BrandLogo from "../components/BrandLogo";
export default function Chat() {
  const { sessionId } = useParams();
  return <ChatSession key={sessionId} />;
}

function ChatSession() {
  const voice = useVoice();
  const [voiceMode, setVoiceMode] = useState(false);
  const [models, setModels] = useState<string[]>([]);
  const [model, setModel] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    API.get<string[]>("/chat/models", { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted && Array.isArray(data)) {
        setModels(data);
        setModel(data[0] || "");
      }
    }).catch(() => { /* Older servers still support the default model. */ });
    return () => controller.abort();
  }, []);

  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [historyState, setHistoryState] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);
  const { sessionId } = useParams();
  const [image, setImage] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [noteFile, setNoteFile] = useState<File | null>(null);
  const [ocrMode, setOcrMode] = useState("eng");
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const context = useContext(AuthContext);
  const email = context?.email ?? "";
  const avatarLetter = email ? email[0].toUpperCase() : "U";

  const statusTimer = useRef<number | undefined>(undefined);
  const attachment = useRef<AbortController | null>(null);
  // Load history
  useEffect(() => {
    const history = new AbortController();
    const loadHistory = async () => {
      if (!sessionId) return;
      try {
        const res = await API.get(`/chat/history/${sessionId}`, { signal: history.signal });
        if (history.signal.aborted) return;
        setMessages(res.data);
        setHistoryState("ready");
      } catch {
        if (!history.signal.aborted) setHistoryState("failed");
      }
    };
    void loadHistory();
    return () => {
      history.abort();
      controllerRef.current?.abort();
      attachment.current?.abort();
      attachment.current = null;
      clearTimeout(statusTimer.current);
    };
  }, [sessionId, attempt]);

  // Auto-scroll
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Cleanup image object URLs
  useEffect(() => {
    return () => {
      if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    };
  }, [imagePreviewUrl]);

  const setImageFile = (file: File | null) => {
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    setImage(file);
    setImagePreviewUrl(file ? URL.createObjectURL(file) : null);
  };

  const editQuestion = (text: string) => {
    setQuestion(text);
    const input = inputRef.current;
    if (input) {
      input.focus();
      requestAnimationFrame(() => {
        input.style.height = "auto";
        input.style.height = Math.min(input.scrollHeight, 120) + "px";
      });
    }
  };

  const handleStop = () => {
    controllerRef.current?.abort();
  };

  const handleAttachment = async (file: File, type: "pdf" | "note") => {
    attachment.current?.abort();
    const controller = new AbortController();
    attachment.current = controller;
    setProcessing(true);
    clearTimeout(statusTimer.current);
    try {
      setUploadStatus("Processing " + file.name + "…");
      const form = new FormData();
      form.append(type, file);
      if (type === "pdf") form.append("ocrMode", ocrMode);
      form.append("sessionId", sessionId || "");
      const { data } = await API.post(type === "pdf" ? "/chat/pdf" : "/notes/upload", form, { signal: controller.signal });
      await waitForJob(data.jobId, controller.signal);
      setUploadStatus("✓ Added to chat knowledge");
    } catch (error) {
      if (controller.signal.aborted) return;
      if (type === "pdf") setPdfFile(null);
      else setNoteFile(null);
      setUploadStatus(uploadError(error));
    } finally {
      if (!controller.signal.aborted) {
        setProcessing(false);
        attachment.current = null;
        statusTimer.current = window.setTimeout(() => setUploadStatus(null), 4000);
      }
    }
  };

  const handleAsk = async (questionText = question) => {
    const question = questionText;
    if (historyState !== "ready" || !question.trim() || loading || attachment.current) return;
    const controller = new AbortController();
    voice.stop();
    controllerRef.current = controller;
    let placeholder = false;
    try {
      setLoading(true);
      setError(null);
      if (inputRef.current) inputRef.current.style.height = "auto";

      const userMsg: Message = {
        role: "User",
        content: question,
        image: imagePreviewUrl ?? undefined,
      };
      setMessages((prev) => [...prev, userMsg]);
      setQuestion("");

      // IMAGE CHAT
      if (image) {
        const formData = new FormData();
        formData.append("image", image);
        formData.append("ocrMode", ocrMode);
        formData.append("question", question);
        if (model) formData.append("model", model);
        formData.append("sessionId", sessionId || "");
        const res = await API.post("/chat/image", formData, { signal: controller.signal });
        const result = await waitForJob(res.data.jobId, controller.signal);
        controller.signal.throwIfAborted();
        setMessages((prev) => [...prev, { role: "AI", content: result.answer, model }]);
        if (voiceMode && result.answer) voice.speak(result.answer);
        setImageFile(null);
        setPdfFile(null);
        setNoteFile(null);
        return;
      }

      // STREAMING CHAT — uses native fetch() because Axios cannot stream in browser
      const token = getAccessToken();

      const send = (token: string | null) => fetch(`${API_BASE_URL}/chat/ask?format=ndjson`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ question, sessionId, model: model || undefined }),
        signal: controller.signal,
      });

      let response = await send(token);
      if (response.status === 401 && token) response = await send(await renewToken(token));
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw { response: { data: errData } };
      }

      placeholder = true;
      setMessages(prev => [...prev, { role: "AI", content: "" }]);
      const update = (answer: Answer) => {
        setMessages(prev => [...prev.slice(0, -1), { ...answer, role: "AI" }]);
      };
      const answer = await readAnswer(response, content => update({ content }));
      controller.signal.throwIfAborted();
      update(answer);
      if (voiceMode) voice.speak(answer.content);
    } catch (error) {
      if (placeholder) setMessages(prev => prev.at(-1)?.role === "AI" && !prev.at(-1)?.content ? prev.slice(0,-1) : prev);
      setQuestion(question);
      if (controller.signal.aborted) return;
      const err = error as { response?: { data?: { message?: string; error?: string } }; message?: string };
      setError(err.response?.data?.error || err.response?.data?.message || err.message || "Message failed. Please try again.");
    } finally {
      if (controllerRef.current === controller) setLoading(false);
    }
  };

  const hasAttachment = image || pdfFile || noteFile;
  const ready = historyState === "ready";
  const previous = messages.at(-2);

  return (
    <div className="flex flex-col h-[calc(100vh-3.5rem-4rem)]">

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto px-1 py-4 space-y-6">
        {historyState === "loading" && <p role="status" className="text-sm text-[#5A6275]">Loading conversation…</p>}
        {historyState === "failed" && (
          <div role="alert" className="text-center py-12 text-[#141824]">
            Couldn’t load this conversation.
            <button className="ml-3 text-[#2347D9] font-medium underline" onClick={() => {
              setHistoryState("loading");
              setAttempt(n => n + 1);
            }}>Retry</button>
          </div>
        )}
        {ready && !messages.length && (
          <div className="flex flex-col items-center justify-center min-h-full text-center gap-4 py-8">
            <BrandLogo variant="icon" size="lg" />
            <div>
              <h2 className="font-serif text-2xl font-semibold text-[#141824]">{hasAttachment ? "What do you need from this file?" : "Ask about your work"}</h2>
              <p className="text-sm text-[#5A6275] max-w-sm mt-1">
                {hasAttachment ? "Choose a prompt to edit or type your own question." : "Use + to add a PDF, photo or text note, or ask about files already in your workspace."}
              </p>
            </div>
            {!hasAttachment && (
              <div className="flex flex-wrap justify-center gap-2 max-w-lg mt-2">
                {[
                  "Summarize my recent documents",
                  "Extract key deadlines and owners",
                  "Draft a follow-up email from my notes",
                ].map((starter) => (
                  <button
                    key={starter}
                    type="button"
                    onClick={() => editQuestion(starter)}
                    className="rounded-xl bg-white border border-[#E4E1D8] hover:border-[#2347D9] px-3.5 py-2 text-xs font-medium text-[#141824] transition-colors shadow-sm"
                  >
                    {starter}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {messages.map((msg, idx) => (
          <div key={idx} className={`flex gap-3 ${msg.role === "User" ? "justify-end" : "justify-start"}`}>
            {/* AI avatar */}
            {msg.role === "AI" && (
              <div className="w-8 h-8 rounded-full bg-[#EEF2FF] border border-[#2347D9]/25 flex items-center justify-center text-[#2347D9] text-xs font-mono font-bold shrink-0 mt-0.5">
                AI
              </div>
            )}

            <div className={`min-w-0 max-w-2xl ${msg.role === "User" ? "items-end" : "items-start"} flex flex-col gap-1`}>
              <div
                className={`max-w-full overflow-x-auto break-words px-4 py-3 rounded-2xl text-sm leading-relaxed shadow-paper ${msg.role === "User"
                    ? "bg-[#2347D9] text-white rounded-tr-sm"
                    : "bg-white border border-[#E4E1D8] text-[#141824] rounded-tl-sm"
                  }`}
              >
                {msg.image && (
                  <img
                    src={msg.image}
                    alt="attachment"
                    className="max-w-full sm:max-w-xs rounded-xl mb-3 border border-black/10"
                  />
                )}
                <div className={`prose prose-sm max-w-none ${msg.role === "User" ? "prose-invert" : ""}`}>
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
                </div>
              </div>

              {msg.role === "AI" && msg.sources && <Sources sources={msg.sources} />}
              {msg.role === "AI" && msg.content && (idx < messages.length - 1 || !loading) && (
                <div className="flex flex-wrap items-center gap-x-4 text-xs text-[#5A6275]">
                  {msg.model && <span className="break-all font-mono">{msg.model}</span>}
                  <AnswerActions text={msg.content + (msg.sources?.length
                    ? "\n\nSources\n" + msg.sources.map(s => `[S${s.number}] ${s.sourceName} · Passage ${s.chunkIndex + 1}`).join("\n")
                    : "")} />
                  {voice.canSpeak && !voice.speaking && !voice.listening && (
                    <button className="flex items-center gap-1.5 py-1.5 hover:text-[#141824] transition-colors" onClick={() => voice.speak(msg.content)}>
                      <Volume2 size={14} />Listen
                    </button>
                  )}
                  {idx === messages.length - 1 && previous?.role === "User" && !previous.image && !question && (
                    <button onClick={() => editQuestion(previous.content)} className="flex items-center gap-1.5 py-1.5 hover:text-[#141824] transition-colors">
                      Edit question
                    </button>
                  )}
                  {idx === messages.length - 1 && previous?.role === "User" && !previous.image && !question && !hasAttachment && (
                    <button onClick={() => handleAsk(previous.content)} className="flex items-center gap-1.5 py-1.5 hover:text-[#141824] transition-colors">
                      <RefreshCw size={14} />Ask again
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* User avatar */}
            {msg.role === "User" && (
              <div className="w-8 h-8 rounded-full bg-[#141824] flex items-center justify-center text-white text-xs font-bold shrink-0 mt-0.5">
                {avatarLetter}
              </div>
            )}
          </div>
        ))}

        {/* Typing indicator */}
        {loading && messages.at(-1)?.role !== "AI" && (
          <div className="flex gap-3 justify-start">
            <div className="w-8 h-8 rounded-full bg-[#EEF2FF] border border-[#2347D9]/25 flex items-center justify-center text-[#2347D9] text-xs font-mono font-bold shrink-0">
              AI
            </div>
            <div className="bg-white border border-[#E4E1D8] rounded-2xl rounded-tl-sm px-4 py-3 flex items-center gap-1.5 shadow-paper">
              <span className="w-1.5 h-1.5 bg-[#2347D9] rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
              <span className="w-1.5 h-1.5 bg-[#2347D9] rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
              <span className="w-1.5 h-1.5 bg-[#2347D9] rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
            </div>
          </div>
        )}

          {error && (
            <div className="mx-1 my-4 p-3 rounded-xl bg-[#FEF1EE] border border-[#E85D3F]/30 text-[#D14B2E] text-sm">
              {error}
            </div>
          )}
          <div ref={bottomRef} />
      </div>

      {/* Upload status banner */}
      {uploadStatus && (
        <div className={`mx-1 mb-2 px-4 py-2 rounded-xl text-sm flex items-center gap-2 transition-all ${
          uploadStatus.startsWith("✓")
            ? "bg-[#ECFDF5] border border-[#0F766E]/25 text-[#0F766E]"
            : uploadStatus.startsWith("✕")
              ? "bg-[#FEF1EE] border border-[#E85D3F]/30 text-[#D14B2E]"
              : "bg-[#EEF2FF] border border-[#2347D9]/25 text-[#2347D9]"
        }`}>
          {!uploadStatus.startsWith("✓") && !uploadStatus.startsWith("✕") && (
            <div className="w-3.5 h-3.5 border-2 border-[#2347D9]/30 border-t-[#2347D9] rounded-full animate-spin shrink-0" />
          )}
          {uploadStatus}
        </div>
      )}

      {/* Attachment previews */}
      {hasAttachment && (
        <div className="flex gap-2 mb-2 flex-wrap px-1">
          {image && imagePreviewUrl && (
            <div className="relative group">
              <img src={imagePreviewUrl} className="w-14 h-14 object-cover rounded-xl border border-[#E4E1D8]" />
              <button
                onClick={() => setImageFile(null)}
                className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-white border border-[#E4E1D8] rounded-full flex items-center justify-center text-[#5A6275] hover:text-[#E85D3F] text-xs shadow-sm"
              >✕</button>
            </div>
          )}
          {pdfFile && (
            <div className="flex items-center gap-2 bg-white border border-[#E4E1D8] rounded-xl px-3 py-2 shadow-sm">
              <svg className="w-4 h-4 text-[#2347D9]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
              </svg>
              <span className="text-xs text-[#141824] font-medium max-w-[120px] truncate">{pdfFile.name}</span>
              <button onClick={() => setPdfFile(null)} className="text-[#5A6275] hover:text-[#E85D3F] text-xs">✕</button>
            </div>
          )}
          {noteFile && (
            <div className="flex items-center gap-2 bg-white border border-[#E4E1D8] rounded-xl px-3 py-2 shadow-sm">
              <svg className="w-4 h-4 text-[#0F766E]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25" />
              </svg>
              <span className="text-xs text-[#141824] font-medium max-w-[120px] truncate">{noteFile.name}</span>
              <button onClick={() => setNoteFile(null)} className="text-[#5A6275] hover:text-[#E85D3F] text-xs">✕</button>
            </div>
          )}
        </div>
      )}

      {ready && hasAttachment && !loading && !processing && !voice.listening && !question && (
        <div className="mb-3"><DocumentActions onChoose={(_, prompt) => editQuestion(prompt)} /></div>
      )}

      <div className="flex items-center justify-between gap-2 py-2 text-sm text-[#5A6275]">
        {models.length ? (
          <select aria-label="Chat model" value={model} disabled={loading || voice.listening}
            onChange={e => setModel(e.target.value)}
            className="min-w-0 max-w-[52%] rounded-lg border border-[#E4E1D8] bg-white text-[#141824] px-2.5 py-1.5 text-xs font-mono shadow-sm">
            {models.map(name => <option key={name} value={name}>{name}</option>)}
          </select>
        ) : <span className="text-xs font-mono text-[#5A6275]">Default model</span>}
        {voice.speaking ? (
          <button onClick={voice.stop} className="flex items-center gap-2 py-1.5 text-[#2347D9] font-medium"><Square size={14} />Stop audio</button>
        ) : (
          <button aria-pressed={voiceMode} disabled={loading} onClick={() => {
            voice.stop();
            setVoiceMode(!voiceMode);
          }} className="flex items-center gap-2 py-1.5 hover:text-[#141824] aria-pressed:text-[#2347D9] font-medium transition-colors">
            <Mic size={16} />{voiceMode ? "Exit voice" : "Voice mode"}
          </button>
        )}
      </div>
      {voiceMode && !voice.speaking && (
        <div className="mb-2 flex items-center justify-between gap-3 rounded-xl bg-[#EEF2FF] border border-[#2347D9]/20 p-3">
          <p className="text-xs leading-5 text-[#141824]" role="status">
            {!voice.canListen ? "Speech input unavailable in this browser. Type your question."
              : voice.listening ? "Listening… Pause to send."
              : question ? "Send or clear your draft to talk."
              : "Talk to send one question. Your browser may process audio online."}
            {voice.canSpeak ? " Replies play aloud." : " Replies appear as text."}
          </p>
          {voice.canListen && (
            <button disabled={!ready || loading || processing || !!question}
              className="shrink-0 rounded-lg px-3 py-2 bg-[#2347D9] text-white text-sm font-medium disabled:opacity-50"
              onClick={() => voice.listening ? voice.stop() : voice.listen(text => void handleAsk(text))}>
              {voice.listening ? "Cancel" : "Talk"}
            </button>
          )}
        </div>
      )}
      {voice.notice && <p className="text-sm text-[#E85D3F] mb-2" role="alert">{voice.notice}</p>}
      {/* Input bar */}
      <div className="border border-[#E4E1D8] bg-white rounded-2xl p-3 flex items-end gap-3 shadow-paper-lg focus-within:border-[#2347D9] focus-within:ring-2 focus-within:ring-[#2347D9]/15 transition-all">

        {/* Attach button */}
        <div className="relative shrink-0">
          <button
            aria-label="Attach file" disabled={!ready || loading || processing || voice.listening}
            onClick={() => setShowAttachMenu(!showAttachMenu)}
            className="w-9 h-9 rounded-xl bg-[#EFECE4] hover:bg-[#E4E1D8] flex items-center justify-center text-[#141824] transition"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
          </button>

          {/* Outside-click overlay — must render BEFORE the menu so menu is on top */}
          {showAttachMenu && (
            <div className="fixed inset-0 z-40" onClick={() => setShowAttachMenu(false)} />
          )}

          {showAttachMenu && (
            <div className="absolute bottom-12 left-0 bg-white border border-[#E4E1D8] rounded-xl shadow-paper-lg w-56 overflow-hidden z-50">
              <div className="p-3 border-b border-[#E4E1D8]"><OcrMode value={ocrMode} onChange={setOcrMode} /></div>
              {[
                { id: "imageInput", emoji: "🖼", label: "Upload Image" },
                { id: "pdfInput", emoji: "📄", label: "Upload PDF" },
                { id: "noteInput", emoji: "📝", label: "Add Note" },
              ].map(({ id, emoji, label }) => (
                <button
                  key={id}
                  onClick={() => {
                    document.getElementById(id)?.click();
                    setShowAttachMenu(false);
                  }}
                  className="flex items-center gap-3 w-full text-left px-4 py-2.5 text-sm text-[#141824] hover:bg-[#F7F6F2] transition"
                >
                  <span>{emoji}</span> {label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Textarea */}
        <textarea
          ref={inputRef}
          rows={1}
          value={question}
          onChange={(e) => {
            setQuestion(e.target.value);
            e.target.style.height = "auto";
            e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px";
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              handleAsk();
            }
          }}
          placeholder="Ask anything… (Shift+Enter for new line)"
          aria-label="Question" disabled={loading || !ready || voice.listening}
          className="min-w-0 flex-1 bg-transparent text-sm text-[#141824] placeholder-[#5A6275]/65 resize-none focus:outline-none min-h-[36px] max-h-[120px] py-1.5 leading-relaxed"
        />

        {/* Send / Stop */}
        {loading ? (
          <button
            aria-label="Stop response" onClick={handleStop}
            className="shrink-0 w-9 h-9 rounded-xl bg-[#E85D3F] hover:bg-[#D14B2E] flex items-center justify-center transition shadow-sm"
          >
            <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 24 24">
              <rect x="6" y="6" width="12" height="12" rx="1" />
            </svg>
          </button>
        ) : (
          <button
            aria-label="Send question" onClick={() => handleAsk()}
            disabled={!ready || processing || voice.listening || !question.trim()}
            className="shrink-0 w-9 h-9 rounded-xl bg-[#2347D9] hover:bg-[#1B38B3] text-white disabled:opacity-40 flex items-center justify-center transition shadow-sm"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
            </svg>
          </button>
        )}
      </div>

      {/* Hidden file inputs */}
      <input id="imageInput" type="file" accept="image/png,image/jpeg,image/webp" hidden
        onChange={(e) => setImageFile(e.target.files?.[0] || null)} />
      <input id="pdfInput" type="file" accept=".pdf" hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) { setPdfFile(f); handleAttachment(f, "pdf"); }
        }} />
      <input id="noteInput" type="file" accept=".txt,.md" hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) { setNoteFile(f); handleAttachment(f, "note"); }
        }} />


    </div>
  );
}
