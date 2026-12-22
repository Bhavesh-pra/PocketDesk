import { AlignLeft, ListChecks, Mail } from "lucide-react";
import { motion } from "framer-motion";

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
      {actions.map(({ label, icon: Icon, prompt }, index) => {
        const isSelected = selected === index;
        return (
          <button
            key={label}
            aria-pressed={selected === undefined ? undefined : isSelected}
            onClick={() => onChoose(index, prompt)}
            className={`relative flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2347D9] ${
              isSelected
                ? "text-white font-semibold"
                : "bg-[#EFECE4]/70 text-[#141824] border border-[#E4E1D8] hover:border-[#141824]/25 hover:bg-[#EFECE4]"
            }`}
          >
            {isSelected && (
              <motion.span
                layoutId="doc-action-pill"
                transition={{ type: "spring", stiffness: 380, damping: 32 }}
                className="absolute inset-0 rounded-lg bg-[#2347D9] shadow-sm"
                aria-hidden="true"
              />
            )}
            <Icon size={15} className="relative z-10" />
            <span className="relative z-10">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
