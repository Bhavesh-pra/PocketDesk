import { useState } from "react";
import { Copy, Download } from "lucide-react";

export default function AnswerActions({ text }: { text: string }) {
  const [status, setStatus] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("Copied");
    } catch {
      setStatus("Clipboard unavailable. Select the text or download it.");
    }
  }

  function download() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([text], { type: "text/markdown;charset=utf-8" }));
    link.download = "PocketDesk-answer.md";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  return (
    <>
      <button onClick={copy} className="flex items-center gap-1.5 py-1.5 hover:text-[#141824] transition-colors">
        <Copy size={14} />Copy
      </button>
      <button onClick={download} className="flex items-center gap-1.5 py-1.5 hover:text-[#141824] transition-colors">
        <Download size={14} />Download .md
      </button>
      <span role="status" className="text-[#2347D9] font-medium">{status}</span>
    </>
  );
}
