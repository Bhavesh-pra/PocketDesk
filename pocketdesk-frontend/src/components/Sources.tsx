import { useState } from "react";
import { ChevronDown } from "lucide-react";
import API from "../services/api";
import type { Source } from "../services/chatStream";

function Passage({ source }: { source: Source }) {
  const [text, setText] = useState("");
  const [failed, setFailed] = useState(false);
  const { sourceType, sourceName, number, chunkIndex, sourceId, digest } = source;
  async function load() {
    setFailed(false);
    try {
      const { data } = await API.get(`/chat/sources/${sourceType}/${sourceId}/${chunkIndex}/${digest}`);
      setText(data.text);
    } catch {
      setFailed(true);
    }
  }
  return (
    <details className="group border-l-2 border-blue-500/60 pl-3 text-sm"
      onToggle={event => {
        setText("");
        if (event.currentTarget.open) void load();
      }}>
      <summary className="flex items-center gap-2 cursor-pointer list-none py-2 text-blue-300 hover:text-blue-200">
        <span>[S{number}]</span>
        <span className="truncate">{sourceName || sourceType}</span>
        <span className="shrink-0 text-neutral-400 text-xs">Passage {chunkIndex + 1}</span>
        <ChevronDown size={15} className="shrink-0 group-open:rotate-180" />
      </summary>
      {failed ? <p role="alert" className="text-neutral-300">Passage unavailable. The file may have changed or been deleted. <button className="underline" onClick={load}>Retry</button></p>
        : <blockquote className="pb-3 whitespace-pre-wrap break-words text-neutral-300 leading-relaxed">{text || "Loading passage…"}</blockquote>}
    </details>
  );
}

export default function Sources({ sources }: { sources: Source[] }) {
  if (!sources.length) return <p className="text-xs text-neutral-400 mt-1">No workspace sources cited</p>;
  return (
    <div className="w-full max-w-full space-y-1 mt-2">
      <h3 className="text-xs text-neutral-400">Check the cited passages</h3>
      {sources.map(source => <Passage key={source.number} source={source} />)}
    </div>
  );
}
