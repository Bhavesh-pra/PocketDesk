import { useContext } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, CheckSquare, FileText, Image as ImageIcon, MessageSquarePlus, Video } from "lucide-react";
import { AuthContext } from "../context/auth";

const features = [
  {
    path: "/pdfs",
    label: "PDFs",
    desc: "Upload & search documents with AI",
    Icon: FileText,
    tabBorder: "border-t-[#2347D9]",
    iconColor: "text-[#2347D9]",
    iconBg: "bg-[#EEF2FF]",
  },
  {
    path: "/images",
    label: "Images",
    desc: "Albums with OCR text extraction",
    Icon: ImageIcon,
    tabBorder: "border-t-[#0F766E]",
    iconColor: "text-[#0F766E]",
    iconBg: "bg-[#ECFDF5]",
  },
  {
    path: "/videos",
    label: "Videos",
    desc: "YouTube notes & video transcripts",
    Icon: Video,
    tabBorder: "border-t-[#E85D3F]",
    iconColor: "text-[#E85D3F]",
    iconBg: "bg-[#FEF1EE]",
  },
  {
    path: "/todo",
    label: "To-Do",
    desc: "Tasks with smart reminders",
    Icon: CheckSquare,
    tabBorder: "border-t-[#141824]",
    iconColor: "text-[#141824]",
    iconBg: "bg-[#F4FBE0]",
  },
];

export default function Home() {
  const navigate = useNavigate();
  const context = useContext(AuthContext);
  const email = context?.email ?? "";
  const greeting = getGreeting();
  const name = email ? email.split("@")[0] : "there";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 320, damping: 28 }}
      className="space-y-9"
    >
      {/* Hero greeting */}
      <div className="space-y-1.5">
        <p className="text-xs font-mono text-[#5A6275] tracking-wide">
          {greeting}
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#141824]">
          Welcome back, <span className="text-[#2347D9]">{name}</span>
        </h1>
        <p className="text-[#5A6275] text-sm mt-1">
          Your personal workspace. Ask questions across your files or pick up a folder below.
        </p>
      </div>

      {/* Quick action — new chat */}
      <button
        type="button"
        onClick={() => navigate(`/chat/${crypto.randomUUID()}`)}
        className="w-full text-left group flex items-center gap-4 bg-white border border-[#E4E1D8] hover:border-[#2347D9]/60 rounded-2xl px-6 py-4 transition-all duration-200 shadow-paper hover:shadow-paper-lg"
      >
        <div className="w-11 h-11 rounded-xl bg-[#2347D9] flex items-center justify-center shrink-0 text-white group-hover:scale-105 transition-transform shadow-sm">
          <MessageSquarePlus size={20} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-[#141824]">Start a new AI chat</p>
          <p className="text-xs text-[#5A6275] mt-0.5">
            Ask questions about your PDFs, OCR images, or notes
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2347D9] bg-[#EEF2FF] px-3 py-1.5 rounded-lg group-hover:bg-[#2347D9] group-hover:text-white transition-colors shrink-0">
          Open desk
          <ArrowRight size={14} />
        </span>
      </button>

      {/* Feature grid — Color-coded folder tabs */}
      <div>
        <p className="text-xs font-mono text-[#5A6275] tracking-wide mb-4">
          Folders
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {features.map((f) => {
            const Icon = f.Icon;
            return (
              <button
                key={f.path}
                type="button"
                onClick={() => navigate(f.path)}
                className={`text-left group bg-white border border-[#E4E1D8] border-t-4 ${f.tabBorder} hover:border-[#141824]/25 rounded-xl p-5 transition-all duration-200 shadow-paper hover:shadow-paper-lg`}
              >
                <div className="flex items-start justify-between">
                  <div className={`w-10 h-10 rounded-xl ${f.iconBg} ${f.iconColor} flex items-center justify-center mb-4`}>
                    <Icon size={20} />
                  </div>
                  <ArrowRight
                    size={16}
                    className="text-[#5A6275]/40 group-hover:text-[#141824] group-hover:translate-x-0.5 transition-all"
                  />
                </div>
                <p className="text-base font-semibold text-[#141824]">{f.label}</p>
                <p className="text-xs text-[#5A6275] mt-1">{f.desc}</p>
              </button>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}
