import { useEffect, useRef, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { waitForJob, uploadError } from "../services/jobs";
import API from "../services/api";

interface Video {
  _id: string;
  fileName: string;
  createdAt: string;
}

type Tab = "youtube" | "uploaded";

// Extract YouTube video ID from any URL format
function extractYouTubeId(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (!["https:", "http:"].includes(parsed.protocol)) return null;
    const [kind, value] = parsed.pathname.split("/").slice(1);
    const host = parsed.hostname.replace(/^(www|m)\./, "");
    const id = parsed.hostname === "youtu.be" ? kind : host !== "youtube.com" ? null :
      kind === "watch" ? parsed.searchParams.get("v") : ["shorts","live","embed"].includes(kind) ? value : null;
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch { return null; }
}

export default function VideosPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("youtube");

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <button
          onClick={() => navigate("/home")}
          className="flex items-center gap-2 text-[#5A6275] hover:text-[#141824] transition-colors mb-4 group"
        >
          <ArrowLeft size={16} className="group-hover:-translate-x-1 transition-transform" />
          <span className="text-sm font-medium">Back to Home</span>
        </button>

        <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#141824]">Videos</h1>
      </div>

      {/* Tab switcher */}
      <div className="flex gap-1 border-b border-[#E4E1D8]">
        <button
          onClick={() => setTab("youtube")}
          className={`px-5 py-2.5 text-sm font-medium transition ${
            tab === "youtube"
              ? "border-b-2 border-[#2347D9] text-[#2347D9] font-semibold"
              : "text-[#5A6275] hover:text-[#141824]"
          }`}
        >
          YouTube + Notes
        </button>
        <button
          onClick={() => setTab("uploaded")}
          className={`px-5 py-2.5 text-sm font-medium transition ${
            tab === "uploaded"
              ? "border-b-2 border-[#2347D9] text-[#2347D9] font-semibold"
              : "text-[#5A6275] hover:text-[#141824]"
          }`}
        >
          Uploaded Videos
        </button>
      </div>

      {tab === "youtube" && <YouTubeTab />}
      {tab === "uploaded" && <UploadedTab />}
    </div>
  );
}

// ============================================================
// YOUTUBE TAB — player left, notepad right
// ============================================================
function YouTubeTab() {
  const [urlInput, setUrlInput] = useState("");
  const [activeUrl, setActiveUrl] = useState("");
  const [videoId, setVideoId] = useState<string | null>(null);
  const [noteContent, setNoteContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"" | "saved" | "error">("");
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load note whenever activeUrl changes
  useEffect(() => {
    if (!activeUrl) return;

    const loadNote = async () => {
      try {
        const res = await API.get("/video/note", {
          params: { videoUrl: activeUrl }
        });
        setNoteContent(res.data.content || "");
      } catch {
        setSaveStatus("error");
        setNoteContent("");
      }
    };

    loadNote();
  }, [activeUrl]);

  const handleLoad = () => {
    const id = extractYouTubeId(urlInput.trim());
    if (!id) {
      setSaveStatus("error"); // Or another state-based warning
      console.error("Invalid YouTube URL");
      return;
    }
    setVideoId(id);
    setActiveUrl(urlInput.trim());
    setSaveStatus("");
  };

  // Debounced auto-save — saves 1.5s after user stops typing
  const handleNoteChange = useCallback(
    (value: string) => {
      setNoteContent(value);
      setSaveStatus("");

      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);

      saveTimerRef.current = setTimeout(async () => {
        if (!activeUrl) return;
        setSaving(true);
        try {
          await API.post("/video/note", {
            videoUrl: activeUrl,
            content: value,
            videoTitle: ""
          });
          setSaveStatus("saved");
        } catch {
          setSaveStatus("error");
        } finally {
          setSaving(false);
        }
      }, 1500);
    },
    [activeUrl]
  );

  return (
    <div className="space-y-4">
      {/* URL Input */}
      <div className="flex gap-3">
        <input
          type="text"
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder="Paste YouTube URL — e.g. https://youtube.com/watch?v=..."
          onKeyDown={(e) => {
            if (e.key === "Enter") handleLoad();
          }}
          className="flex-1 bg-white border border-[#E4E1D8] px-4 py-2.5 text-sm text-[#141824] placeholder-[#5A6275]/60 focus:outline-none focus:border-[#2347D9] focus:ring-2 focus:ring-[#2347D9]/15 rounded-xl shadow-sm"
        />
        <button
          onClick={handleLoad}
          className="bg-[#2347D9] hover:bg-[#1B38B3] text-white text-sm font-semibold px-5 py-2.5 transition rounded-xl shadow-sm"
        >
          Load
        </button>
      </div>

      {/* Player + Notepad */}
      {videoId ? (
        <div className="flex flex-col lg:flex-row gap-4 lg:h-[520px]">
          {/* Left: YouTube Player */}
          <div className="flex-[6] bg-black rounded-2xl overflow-hidden shadow-paper min-h-[260px]">
            <iframe
              key={videoId}
              src={`https://www.youtube.com/embed/${videoId}`}
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>

          {/* Right: Notepad */}
          <div className="flex-[4] flex flex-col border border-[#E4E1D8] bg-white rounded-2xl overflow-hidden shadow-paper min-h-[260px]">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#E4E1D8] bg-[#F7F6F2]/70">
              <span className="text-xs text-[#5A6275] font-mono font-medium">
                Video Notes
              </span>
              <span className="text-xs font-mono text-[#5A6275]">
                {saving
                  ? "Saving..."
                  : saveStatus === "saved"
                  ? "✓ Saved"
                  : saveStatus === "error"
                  ? "⚠ Save failed"
                  : "Auto-saves as you type"}
              </span>
            </div>

            <textarea
              value={noteContent}
              onChange={(e) => handleNoteChange(e.target.value)}
              placeholder="Take notes while watching... notes auto-save and will be here next time you open this video."
              className="flex-1 bg-transparent px-4 py-3 text-sm text-[#141824] resize-none focus:outline-none placeholder-[#5A6275]/60 leading-relaxed"
            />
          </div>
        </div>
      ) : (
        <div className="h-64 bg-white border border-dashed border-[#E4E1D8] rounded-2xl flex items-center justify-center text-[#5A6275] text-sm">
          Paste a YouTube URL above and press Load
        </div>
      )}
    </div>
  );
}

// ============================================================
// UPLOADED VIDEOS TAB
// ============================================================
function UploadedTab() {
  const [videos, setVideos] = useState<Video[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState("");
  const [confirmingDelete, setConfirmingDelete] = useState<string | null>(null);

  const loadVideos = async () => {
    try {
      const res = await API.get("/video/list");
      setVideos(res.data);
    } catch {
      console.error("Failed to load videos");
    }
  };

  useEffect(() => {
    loadVideos();
  }, []);

  const handleUpload = async () => {
    if (!file) return;

    const formData = new FormData();
    formData.append("video", file);

    try {
      setUploading(true);
      setProgress("Uploading...");

      const { data } = await API.post("/video/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (e) => {
          if (e.total) {
            const pct = Math.round((e.loaded / e.total) * 100);
            setProgress(`Uploading ${pct}%...`);
          }
        }
      });

      setProgress("Processing transcript... this may take a moment.");
      await waitForJob(data.jobId);
      setFile(null);
      await loadVideos();
      setProgress("Done! Transcript extracted and added to your knowledge base.");
      setTimeout(() => setProgress(""), 4000);
    } catch (err) {
      setProgress(uploadError(err));
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {

    try {
      await API.delete(`/video/${id}`);
      setVideos((prev) => prev.filter((v) => v._id !== id));
    } catch {
      setProgress("Delete failed");
    }
  };

  return (
    <div className="space-y-6">
      {/* Upload Zone */}
      <div className="border border-[#E4E1D8] bg-white p-6 space-y-3 rounded-2xl shadow-paper">
        <p className="text-sm text-[#5A6275]">
          Upload a video — audio will be extracted and transcribed using Whisper,
          then added to your AI knowledge base.
        </p>

        <div className="flex gap-3 flex-wrap items-center">
          <input
            type="file"
            accept="video/mp4,video/quicktime,video/webm"
            disabled={uploading}
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="text-sm text-[#5A6275] file:mr-3 file:bg-[#EFECE4] file:text-[#141824] file:font-medium file:px-3.5 file:py-1.5 file:border file:border-[#E4E1D8] file:text-sm file:cursor-pointer file:rounded-lg"
          />

          {file && !uploading && (
            <button
              onClick={handleUpload}
              className="bg-[#2347D9] hover:bg-[#1B38B3] text-white text-sm font-semibold px-5 py-2 transition rounded-xl shadow-sm"
            >
              Upload & Transcribe
            </button>
          )}

          {file && !uploading && (
            <button
              onClick={() => setFile(null)}
              className="text-[#5A6275] text-sm hover:text-[#141824]"
            >
              Cancel
            </button>
          )}
        </div>

        {progress && (
          <p
            className={`text-sm font-medium ${
              progress.startsWith("Done")
                ? "text-[#0F766E]"
                : progress.includes("failed")
                ? "text-[#E85D3F]"
                : "text-[#2347D9]"
            }`}
          >
            {progress}
          </p>
        )}
      </div>

      {/* Video List */}
      {videos.length === 0 ? (
        <p className="text-sm text-[#5A6275]">No videos uploaded yet.</p>
      ) : (
        <div className="space-y-2.5">
          {videos.map((v) => (
            <div
              key={v._id}
              className="flex items-center justify-between border border-[#E4E1D8] bg-white px-4 py-3 rounded-xl shadow-paper"
            >
              <div>
                <p className="text-sm font-medium text-[#141824]">{v.fileName}</p>
                <p className="text-xs font-mono text-[#5A6275] mt-0.5">
                  {new Date(v.createdAt).toLocaleDateString()}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {confirmingDelete === v._id ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        handleDelete(v._id);
                        setConfirmingDelete(null);
                      }}
                      className="px-2.5 py-1 text-[11px] bg-[#E85D3F] hover:bg-[#D14B2E] text-white rounded-md transition-colors font-semibold"
                    >
                      Confirm
                    </button>
                    <button
                      onClick={() => setConfirmingDelete(null)}
                      className="p-1 hover:bg-[#EFECE4] text-[#5A6275] rounded-md transition-colors"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmingDelete(v._id)}
                    className="text-[#E85D3F] text-xs font-medium hover:text-[#D14B2E] transition p-2 rounded-lg hover:bg-[#FEF1EE]"
                    title="Delete Video"
                  >
                    Delete
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}