import { useEffect, useState } from "react";
import API from "../services/api";

import type { Pdf } from "../types/api";
interface Props {
  refresh: boolean;
}

export default function PdfList({ refresh }: Props) {
  const [pdfs, setPdfs] = useState<Pdf[]>([]);
  const [confirmingDelete, setConfirmingDelete] = useState<string | null>(null);

  const [revision, reload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let timer: number;
    async function poll() {
      try {
        const { data } = await API.get<Pdf[]>("/pdf/all", { signal: controller.signal });
        if (controller.signal.aborted) return;
        setPdfs(old => JSON.stringify(old) === JSON.stringify(data) ? old : data);
        if (data.some(pdf => ["processing","queued"].includes(pdf.processingStatus || ""))) {
          timer = window.setTimeout(poll, 5000);
        }
      } catch {
        if (!controller.signal.aborted) timer = window.setTimeout(poll, 30000);
      }
    }
    void poll();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [refresh, revision]);

  const handleDelete = async (id: string) => {
    try {
      await API.delete(`/pdf/${id}`);
      reload(value => value + 1);
    } catch {
      window.alert("Delete failed");
    }
  };

  const openPdf = async (id: string) => {
    const tab = window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    try {
      const { data } = await API.get("/files/pdf/" + id, { params: { format: "json" } });
      (tab || window).location.replace(data.url);
    } catch {
      tab?.close();
      window.alert("Could not open this PDF.");
    }
  };

  if (pdfs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="w-12 h-12 rounded-full bg-neutral-800 flex items-center justify-center mb-3">
          <svg className="w-6 h-6 text-neutral-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
          </svg>
        </div>
        <p className="text-sm text-neutral-500">No PDFs yet — upload one above</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {pdfs.map((pdf) => (
        <div
          key={pdf._id}
          className="group flex items-center justify-between border border-neutral-700/80 hover:border-neutral-600 bg-neutral-900/60 hover:bg-neutral-800/60 rounded-lg px-4 py-3 transition-all"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-red-500/10 flex items-center justify-center shrink-0">
              <svg className="w-4 h-4 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
              </svg>
            </div>
            <div className="min-w-0">
              <button
                onClick={() => pdf.processingStatus === "completed" && openPdf(pdf._id)}
                disabled={pdf.processingStatus !== "completed"}
                className="text-sm text-neutral-200 hover:text-blue-400 disabled:hover:text-neutral-200 disabled:cursor-wait truncate block max-w-xs text-left transition-colors"
              >
                {pdf.fileName}
              </button>
              {pdf.uploadedAt && (
                <p className="text-xs text-neutral-600">
                  {new Date(pdf.uploadedAt).toLocaleDateString()}
                </p>
              )}
              {pdf.processingStatus && pdf.processingStatus !== "completed" && (
                <p className={`text-xs mt-1 ${pdf.processingStatus === "failed" ? "text-red-400" : "text-amber-400"}`}>
                  {pdf.processingStatus === "failed" ? `Indexing failed${pdf.processingError ? `: ${pdf.processingError}` : ""}` : `Indexing ${pdf.processingStatus}...`}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {confirmingDelete === pdf._id ? (
              <div className="flex items-center gap-1.5 animate-in fade-in slide-in-from-right-1 duration-200">
                <button
                  onClick={() => {
                    handleDelete(pdf._id);
                    setConfirmingDelete(null);
                  }}
                  className="px-2 py-1 text-[10px] bg-red-600 hover:bg-red-700 text-white rounded transition-colors font-semibold"
                >
                  Confirm
                </button>
                <button
                  onClick={() => setConfirmingDelete(null)}
                  className="p-1 hover:bg-neutral-800 text-neutral-400 rounded transition-colors"
                >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            ) : (
              <button
                onClick={() => setConfirmingDelete(pdf._id)}
                className="opacity-0 group-hover:opacity-100 text-neutral-500 hover:text-red-400 transition-all p-1.5 rounded-lg hover:bg-neutral-800"
                title="Delete PDF"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                </svg>
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
