import { useNavigate } from "react-router-dom";
import { ArrowLeft, FileText } from "lucide-react";
import PdfUpload from "../components/PdfUpload";
import PdfList from "../components/PdfList";
import { useState } from "react";

export default function PdfPage() {
  const [refresh, setRefresh] = useState(false);
  const navigate = useNavigate();

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <button
          onClick={() => navigate("/home")}
          className="flex items-center gap-2 text-[#5A6275] hover:text-[#141824] transition-colors mb-4 group"
        >
          <ArrowLeft size={16} className="group-hover:-translate-x-1 transition-transform" />
          <span className="text-sm font-medium">Back to Home</span>
        </button>

        <div className="flex items-center gap-3 mb-1">
          <div className="w-10 h-10 rounded-xl bg-[#EEF2FF] text-[#2347D9] flex items-center justify-center">
            <FileText size={20} />
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#141824]">PDF Library</h1>
        </div>
        <p className="text-sm text-[#5A6275] ml-[52px]">
          Upload documents — they&apos;ll be indexed and searchable via AI chat
        </p>
      </div>

      {/* Upload card */}
      <div className="bg-white border border-[#E4E1D8] rounded-2xl p-6 shadow-paper">
        <PdfUpload onUploadSuccess={() => setRefresh(!refresh)} />
      </div>

      {/* File list card */}
      <div className="bg-white border border-[#E4E1D8] rounded-2xl p-6 shadow-paper">
        <h3 className="text-xs font-mono font-semibold text-[#5A6275] tracking-wide mb-4">
          Your documents
        </h3>
        <PdfList refresh={refresh} />
      </div>
    </div>
  );
}
