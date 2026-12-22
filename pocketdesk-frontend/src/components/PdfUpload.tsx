import { useState } from "react";
import { uploadError } from "../services/jobs";
import OcrMode from "./OcrMode";
import API from "../services/api";

interface Props {
  onUploadSuccess: () => void;
}

export default function PdfUpload({ onUploadSuccess }: Props) {
  const [ocrMode, setOcrMode] = useState("eng");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  const handleUpload = async () => {
    if (!file) return;
    try {
      setLoading(true);
      setMessage(null);
      const formData = new FormData();
      formData.append("pdf", file);
      formData.append("ocrMode", ocrMode);
      const response = await API.post("/pdf/upload", formData);
      const status = response.data?.pdf?.processingStatus;
      setMessage({
        text: status === "queued" ? "PDF uploaded and queued for indexing" : "PDF uploaded successfully",
        ok: true
      });
      setFile(null);
      onUploadSuccess();
    } catch (err) {
      setMessage({ text: uploadError(err), ok: false });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <h3 className="text-xs font-mono font-semibold text-[#5A6275] tracking-wide">Upload PDF</h3>

      {/* Drop zone */}
      <label className="flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[#E4E1D8] hover:border-[#2347D9]/60 rounded-xl p-8 cursor-pointer transition-colors group bg-[#F7F6F2]/70 hover:bg-[#EEF2FF]/30">
        <div className="w-12 h-12 rounded-full bg-[#EEF2FF] flex items-center justify-center group-hover:scale-105 transition-transform">
          <svg className="w-6 h-6 text-[#2347D9]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
          </svg>
        </div>
        {file ? (
          <div className="text-center">
            <p className="text-sm text-[#2347D9] font-semibold">{file.name}</p>
            <p className="text-xs font-mono text-[#5A6275] mt-0.5">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
          </div>
        ) : (
          <div className="text-center">
            <p className="text-sm text-[#141824]">Drop a PDF here or <span className="text-[#2347D9] font-semibold">browse</span></p>
            <p className="text-xs text-[#5A6275] mt-0.5">Supports scanned PDFs via OCR</p>
          </div>
        )}
        <input
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
        />
      </label>

      <OcrMode value={ocrMode} onChange={setOcrMode} />
      {file && (
        <div className="flex items-center gap-3">
          <button
            onClick={handleUpload}
            disabled={loading}
            className="flex items-center gap-2 bg-[#2347D9] hover:bg-[#1B38B3] disabled:opacity-60 text-white text-sm px-5 py-2.5 rounded-xl transition font-semibold shadow-sm"
          >
            {loading ? (
              <>
                <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"/>
                </svg>
                Uploading...
              </>
            ) : "Upload & Index"}
          </button>
          <button
            onClick={() => setFile(null)}
            className="text-xs text-[#5A6275] hover:text-[#141824] transition"
          >
            Cancel
          </button>
        </div>
      )}

      {message && (
        <p className={`text-sm font-medium ${message.ok ? "text-[#0F766E]" : "text-[#E85D3F]"}`}>
          {message.ok ? "✓ " : "⚠ "}{message.text}
        </p>
      )}
    </div>
  );
}
