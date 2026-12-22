import { useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, FileText, Images, ListChecks, Sparkles, Video } from "lucide-react";
import DocumentActions from "../components/DocumentActions";
import PublicLayout from "../layout/PublicLayout";

const examples = [
  "The team chose a 20-reader pilot for May 14. A public release depends on feedback from the pilot.",
  "• Priya — Send invitations by May 8.\n• Leo — Prepare the survey by May 12.\n• Unassigned — Review feedback before public release.",
  "Hi team,\n\nWe’re starting with 20 readers on May 14. Priya, please send invites by May 8. Leo, please have the survey ready by May 12. Who can review feedback before we go public?",
];

function Sample() {
  const [selected, select] = useState(0);
  return (
    <div className="relative">
      {/* Subtle Cobalt + Citron studio light wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-5 rounded-[2.25rem] bg-gradient-to-tr from-[#2347D9]/10 via-transparent to-[#D4F358]/25 blur-2xl"
      />
      <section
        aria-label="Interactive example"
        className="relative rounded-2xl bg-white border border-[#E4E1D8] p-4 sm:p-6 shadow-paper-lg"
      >
        <div className="flex items-center justify-between gap-2 mb-4 text-sm text-[#5A6275]">
          <span className="flex gap-2 items-center font-medium text-[#141824]">
            <FileText size={16} className="text-[#2347D9]" />
            Pilot notes.pdf
          </span>
          <span className="font-mono text-xs text-[#5A6275] bg-[#EFECE4] px-2.5 py-1 rounded-md border border-[#E4E1D8]">
            Sample document
          </span>
        </div>

        {/* Tactile archival paper card */}
        <article className="rounded-xl bg-[#F7F6F2] p-5 sm:p-7 text-[#141824] border border-[#E4E1D8]">
          <h2 className="font-serif text-2xl font-semibold tracking-tight text-[#141824]">
            Book club launch
          </h2>
          <p className="mt-3 text-[15px] leading-7 text-[#141824]/85">
            We agreed to{" "}
            <span className="relative inline">
              <span
                className={`relative z-10 px-1 rounded-sm transition-colors duration-300 ${
                  selected === 0 ? "bg-[#D4F358] text-[#141824] font-medium" : ""
                }`}
              >
                start with 20 readers on May 14
              </span>
            </span>
            .{" "}
            <span
              className={`px-1 rounded-sm transition-colors duration-300 ${
                selected === 1 ? "bg-[#D4F358] text-[#141824] font-medium" : ""
              }`}
            >
              Priya will send invitations by May 8. Leo will prepare the survey by May 12.
            </span>{" "}
            We’ll review feedback before opening the club to everyone.
          </p>
        </article>

        <div className="my-5">
          <DocumentActions selected={selected} onChoose={select} />
        </div>

        <div className="border-t border-[#E4E1D8] pt-4">
          <h3 className="flex items-center gap-1.5 text-xs font-mono font-semibold text-[#2347D9]">
            <Sparkles size={13} />
            AI response
          </h3>
          <AnimatePresence mode="wait">
            <motion.p
              key={selected}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              aria-live="polite"
              className="mt-2 whitespace-pre-line text-sm leading-6 text-[#141824]/85 sm:min-h-32"
            >
              {examples[selected]}
            </motion.p>
          </AnimatePresence>
        </div>
      </section>
    </div>
  );
}

export default function Landing() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-7xl px-5 sm:px-10">
        {/* Hero */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 28 }}
          className="grid lg:grid-cols-[.9fr_1.1fr] items-center gap-10 lg:gap-16 py-12 lg:py-20"
        >
          <div>
            <h1 className="font-serif text-4xl sm:text-6xl font-semibold tracking-tight leading-tight sm:leading-[1.06] text-[#141824]">
              Turn meeting notes into a clear plan.
            </h1>
            <p className="mt-5 max-w-md text-lg leading-8 text-[#5A6275]">
              Upload a PDF, text file or photo to PocketDesk. Ask AI to pull out deadlines, identify who owns each task or write your follow-up email.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/signup"
                className="inline-flex items-center gap-2.5 rounded-xl bg-[#2347D9] px-6 py-3.5 font-semibold text-white hover:bg-[#1B38B3] transition-colors shadow-paper"
              >
                Start for free <ArrowRight size={18} />
              </Link>
              <Link
                to="/features"
                className="inline-flex items-center gap-2 rounded-xl border border-[#E4E1D8] bg-white px-5 py-3.5 text-sm font-medium text-[#141824] hover:bg-[#EFECE4]/60 transition-colors shadow-sm"
              >
                Explore features
              </Link>
            </div>
          </div>
          <Sample />
        </motion.div>

        {/* How it works */}
        <section className="border-t border-[#E4E1D8] py-12">
          <div className="grid gap-6 md:grid-cols-3">
            {[
              {
                step: "Capture",
                accent: "border-t-[#2347D9]",
                labelColor: "text-[#2347D9]",
                desc: "Drop in PDFs, screenshots, YouTube lectures, or quick notes in one place.",
              },
              {
                step: "Index",
                accent: "border-t-[#0F766E]",
                labelColor: "text-[#0F766E]",
                desc: "PocketDesk extracts text with OCR and organizes your files for instant semantic search.",
              },
              {
                step: "Act",
                accent: "border-t-[#E85D3F]",
                labelColor: "text-[#E85D3F]",
                desc: "Ask questions grounded in your own documents, pull out tasks, and track deadlines.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className={`rounded-xl bg-white border border-[#E4E1D8] border-t-4 ${item.accent} p-6 shadow-paper`}
              >
                <h3 className={`text-base font-semibold ${item.labelColor}`}>{item.step}</h3>
                <p className="mt-2 text-sm leading-6 text-[#5A6275]">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Supporting workspace tools */}
        <section className="border-t border-[#E4E1D8] py-12">
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-[#141824]">
            Keep the rest of your work close
          </h2>
          <div className="grid gap-6 md:grid-cols-3 mt-7">
            {[
              { Icon: Images, color: "text-[#0F766E]", bg: "bg-[#ECFDF5]", title: "Image albums", text: "Group photos by project and extract text from screenshots." },
              { Icon: Video, color: "text-[#E85D3F]", bg: "bg-[#FEF1EE]", title: "Video notes", text: "Save YouTube links and take notes as you watch." },
              { Icon: ListChecks, color: "text-[#2347D9]", bg: "bg-[#EEF2FF]", title: "To-do list", text: "Add your next steps and set reminders for deadlines." },
            ].map(({ Icon, color, bg, title, text }) => (
              <div key={title} className="rounded-xl bg-white border border-[#E4E1D8] p-6 shadow-paper">
                <div className={`w-9 h-9 rounded-lg ${bg} ${color} flex items-center justify-center mb-3`}>
                  <Icon size={19} />
                </div>
                <h3 className="font-semibold text-[#141824]">{title}</h3>
                <p className="text-[#5A6275] mt-1.5 text-sm leading-6">{text}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </PublicLayout>
  );
}
