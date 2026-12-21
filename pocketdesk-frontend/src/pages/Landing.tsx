import { useState } from "react";
import { Link } from "react-router-dom";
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
      {/* Subtle warm amber + jade ambient desk glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-4 rounded-[2rem] bg-gradient-to-tr from-[#E5A93C]/12 via-transparent to-[#2EC4B6]/12 blur-2xl"
      />
      <section
        aria-label="Interactive example"
        className="relative rounded-3xl bg-[#13151B] border border-white/[0.09] p-4 sm:p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2 mb-4 text-sm text-[#9CA3AF]">
          <span className="flex gap-2 items-center font-medium text-[#F4F4F5]">
            <FileText size={16} className="text-[#E5A93C]" />
            Pilot notes.pdf
          </span>
          <span className="font-mono text-xs text-[#9CA3AF] bg-[#1B1E26] px-2.5 py-1 rounded-md border border-white/[0.06]">
            Sample document
          </span>
        </div>

        {/* Tactile archival paper card */}
        <article className="rounded-xl bg-[#FBF9F5] p-5 sm:p-7 text-[#1C1917] shadow-lg ring-1 ring-black/5">
          <h2 className="font-serif text-2xl font-semibold tracking-tight text-[#111827]">
            Book club launch
          </h2>
          <p className="mt-3 text-[15px] leading-7 text-[#292524]">
            We agreed to{" "}
            <mark className={selected === 0 ? "bg-[#FDE68A] px-1 rounded-sm text-[#111827]" : "bg-transparent"}>
              start with 20 readers on May 14
            </mark>
            .{" "}
            <mark className={selected === 1 ? "bg-[#FDE68A] px-1 rounded-sm text-[#111827]" : "bg-transparent"}>
              Priya will send invitations by May 8. Leo will prepare the survey by May 12.
            </mark>{" "}
            We’ll review feedback before opening the club to everyone.
          </p>
        </article>

        <div className="my-5">
          <DocumentActions selected={selected} onChoose={select} />
        </div>

        <div className="border-t border-white/[0.08] pt-4">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#2EC4B6]">
            <Sparkles size={13} />
            AI response
          </h3>
          <p
            aria-live="polite"
            className="mt-2 whitespace-pre-line text-sm leading-6 text-[#E5E7EB] sm:min-h-32"
          >
            {examples[selected]}
          </p>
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
        <div className="grid lg:grid-cols-[.9fr_1.1fr] items-center gap-10 lg:gap-16 py-12 lg:py-20">
          <div>
            <h1 className="text-4xl sm:text-6xl font-semibold tracking-tight leading-tight sm:leading-[1.08] text-[#F4F4F5]">
              Turn meeting notes into a clear plan.
            </h1>
            <p className="mt-5 max-w-md text-lg leading-8 text-[#9CA3AF]">
              Upload a PDF, text file or photo to PocketDesk. Ask AI to pull out deadlines, identify who owns each task or write your follow-up email.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/signup"
                className="inline-flex items-center gap-2.5 rounded-xl bg-[#E5A93C] px-6 py-3.5 font-semibold text-[#0A0B0E] hover:bg-[#F0BA52] transition-colors shadow-lg shadow-[#E5A93C]/10"
              >
                Start for free <ArrowRight size={18} />
              </Link>
              <Link
                to="/features"
                className="inline-flex items-center gap-2 rounded-xl border border-white/[0.1] bg-[#13151B] px-5 py-3.5 text-sm font-medium text-[#F4F4F5] hover:bg-[#1B1E26] transition-colors"
              >
                Explore features
              </Link>
            </div>
          </div>
          <Sample />
        </div>

        {/* How it works */}
        <section className="border-t border-white/[0.08] py-12">
          <div className="grid gap-8 md:grid-cols-3">
            {[
              {
                step: "Capture",
                desc: "Drop in PDFs, screenshots, YouTube lectures, or quick notes in one place.",
              },
              {
                step: "Index",
                desc: "PocketDesk extracts text with OCR and organizes your files for instant semantic search.",
              },
              {
                step: "Act",
                desc: "Ask questions grounded in your own documents, pull out tasks, and track deadlines.",
              },
            ].map((item) => (
              <div key={item.step} className="rounded-2xl bg-[#13151B] border border-white/[0.08] p-6">
                <h3 className="text-base font-semibold text-[#E5A93C]">{item.step}</h3>
                <p className="mt-2 text-sm leading-6 text-[#9CA3AF]">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Supporting workspace tools */}
        <section className="border-t border-white/[0.08] py-12">
          <h2 className="text-2xl font-semibold tracking-tight text-[#F4F4F5]">
            Keep the rest of your work close
          </h2>
          <div className="grid gap-7 md:grid-cols-3 mt-7">
            {[
              { Icon: Images, title: "Image albums", text: "Group photos by project and extract text from screenshots." },
              { Icon: Video, title: "Video notes", text: "Save YouTube links and take notes as you watch." },
              { Icon: ListChecks, title: "To-do list", text: "Add your next steps and set reminders for deadlines." },
            ].map(({ Icon, title, text }) => (
              <div key={title} className="rounded-2xl bg-[#13151B]/60 border border-white/[0.06] p-6">
                <h3 className="flex items-center gap-2.5 font-medium text-[#F4F4F5]">
                  <Icon className="text-[#2EC4B6]" size={19} />
                  {title}
                </h3>
                <p className="text-[#9CA3AF] mt-2 text-sm leading-6">{text}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </PublicLayout>
  );
}
