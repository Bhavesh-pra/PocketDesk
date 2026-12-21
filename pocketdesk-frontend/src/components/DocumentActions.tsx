import { AlignLeft, ListChecks, Mail } from "lucide-react";

const actions = [
  { label: "Summarize", icon: AlignLeft, prompt: "Summarize the main decisions in this document in three short bullets. Flag any open questions." },
  { label: "Find tasks", icon: ListChecks, prompt: "Extract the action items from this document. Include owners and deadlines where specified, and flag anything missing." },
  { label: "Draft email", icon: Mail, prompt: "Write a short follow-up email based on this document. Include the decisions, owners and next steps. Use only details in the document." },
];

export default function DocumentActions({ selected, onChoose }: {
  selected?: number;
  onChoose: (index: number, prompt: string) => void;
}) {
  return (
    <div role="group" aria-label="Document actions" className="flex flex-wrap gap-2">
      {actions.map(({ label, icon: Icon, prompt }, index) => (
        <button
          key={label}
          aria-pressed={selected === undefined ? undefined : selected === index}
          onClick={() => onChoose(index, prompt)}
          className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C] ${
            selected === index
              ? "bg-[#E5A93C] text-[#0A0B0E] font-semibold shadow-sm"
              : "bg-[#1B1E26] text-[#F4F4F5] border border-white/[0.08] hover:border-white/[0.16] hover:bg-[#222631]"
          }`}
        >
          <Icon size={15} />
          {label}
        </button>
      ))}
    </div>
  );
}
