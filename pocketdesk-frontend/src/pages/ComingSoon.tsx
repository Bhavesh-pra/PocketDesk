import { motion } from "framer-motion";
import { useState } from "react";
import { Mail, Loader2, Sparkles, Cpu, Users, Layers, Milestone } from "lucide-react";
import { isAxiosError } from "axios";
import API from "../services/api";
import PublicLayout from "../layout/PublicLayout";

interface Feature {
  icon: React.ReactNode;
  iconBg: string;
  title: string;
  desc: string;
  progress: number;
  status: "Testing" | "Development" | "Planning";
  badgeColor: string;
}

export default function ComingSoon() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<"idle" | "success" | "error" | "duplicate">("idle");
  const [errorMessage, setErrorMessage] = useState("");

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setStatus("idle");
    setErrorMessage("");

    try {
      const response = await API.post("/subscribe", { email });
      if (response.data?.alreadySubscribed) {
        setStatus("duplicate");
      } else {
        setStatus("success");
        setEmail("");
      }
    } catch (err) {
      setStatus("error");
      if (isAxiosError(err) && err.response?.data?.error) {
        setErrorMessage(err.response.data.error);
      } else if (isAxiosError(err) && err.response?.data?.details?.[0]) {
        setErrorMessage(err.response.data.details[0]);
      } else {
        setErrorMessage("Something went wrong. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const upcomingFeatures: Feature[] = [
    {
      icon: <Users className="text-[#2347D9]" size={22} />,
      iconBg: "bg-[#EEF2FF]",
      title: "Real-time Multi-user Collaboration",
      desc: "Work synchronously with teammates on notes, document annotations, and shared project hubs with live multiplayer cursors.",
      progress: 85,
      status: "Testing",
      badgeColor: "bg-[#EEF2FF] text-[#2347D9] border-[#2347D9]/20",
    },
    {
      icon: <Cpu className="text-[#0F766E]" size={22} />,
      iconBg: "bg-[#ECFDF5]",
      title: "Voice-Activated AI Workspaces",
      desc: "Speak directly to your documents. Ask questions, dictate summaries, and control tasks hands-free using state-of-the-art voice models.",
      progress: 60,
      status: "Development",
      badgeColor: "bg-[#ECFDF5] text-[#0F766E] border-[#0F766E]/20",
    },
    {
      icon: <Layers className="text-[#E85D3F]" size={22} />,
      iconBg: "bg-[#FEF1EE]",
      title: "Universal Semantic Memory Maps",
      desc: "Visualize connection graphs between your uploaded PDFs, video summaries, OCR images, and todos. AI maps your knowledge organically.",
      progress: 40,
      status: "Development",
      badgeColor: "bg-[#FEF1EE] text-[#E85D3F] border-[#E85D3F]/20",
    },
    {
      icon: <Sparkles className="text-[#141824]" size={22} />,
      iconBg: "bg-[#F4FBE0]",
      title: "PocketDesk Mobile App (iOS & Android)",
      desc: "Capture visual notes on the go. Automatically run OCR scans from your device camera, instantly syncing summaries back to your workspace.",
      progress: 15,
      status: "Planning",
      badgeColor: "bg-[#EFECE4] text-[#141824] border-[#E4E1D8]",
    },
  ];

  return (
    <PublicLayout>
      <div className="max-w-5xl mx-auto px-5 sm:px-10 py-14 md:py-20">
        {/* Hero Banner */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 28 }}
          className="text-center max-w-3xl mx-auto mb-16"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EEF2FF] border border-[#2347D9]/20 text-[#2347D9] text-xs font-mono font-medium mb-6">
            <Milestone size={14} />
            Roadmap Update
          </div>

          <h1 className="font-serif text-4xl md:text-6xl font-semibold text-[#141824] tracking-tight leading-tight">
            Building the <span className="text-[#2347D9]">next chapter</span>
          </h1>

          <p className="mt-5 text-base md:text-lg text-[#5A6275]">
            PocketDesk is expanding. Take an early look at what we&apos;re working on and subscribe to get beta access as soon as features roll out.
          </p>
        </motion.div>

        {/* Features Timeline Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-16">
          {upcomingFeatures.map((feat, index) => (
            <div
              key={index}
              className="p-7 rounded-2xl bg-white border border-[#E4E1D8] shadow-paper"
            >
              <div className="flex items-center justify-between mb-5">
                <div className={`w-11 h-11 rounded-xl ${feat.iconBg} flex items-center justify-center`}>
                  {feat.icon}
                </div>
                <span className={`text-xs font-mono font-medium px-2.5 py-1 rounded-full border ${feat.badgeColor}`}>
                  {feat.status}
                </span>
              </div>

              <h3 className="text-lg font-semibold text-[#141824] mb-2">{feat.title}</h3>
              <p className="text-[#5A6275] text-sm leading-relaxed mb-6">{feat.desc}</p>

              <div>
                <div className="flex items-center justify-between text-xs font-mono text-[#5A6275] mb-2">
                  <span>Progress</span>
                  <span className="font-semibold text-[#141824]">{feat.progress}%</span>
                </div>
                <div className="h-2 w-full bg-[#EFECE4] rounded-full overflow-hidden">
                  <div
                    style={{ width: `${feat.progress}%` }}
                    className="h-full rounded-full bg-[#2347D9]"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Subscription Newsletter Box */}
        <div className="rounded-2xl bg-white border border-[#E4E1D8] p-8 md:p-12 text-center max-w-3xl mx-auto shadow-paper-lg">
          <Mail className="mx-auto text-[#2347D9] mb-4" size={36} />
          <h2 className="font-serif text-2xl md:text-3xl font-semibold text-[#141824] mb-3">
            Get notified on release
          </h2>
          <p className="text-[#5A6275] text-sm md:text-base mb-8 max-w-lg mx-auto">
            Join our newsletter. No spam—just technical updates, changelogs, and beta invites.
          </p>

          {status === "success" && (
            <div className="p-4 rounded-xl bg-[#ECFDF5] border border-[#0F766E]/25 text-[#0F766E] mb-6 text-sm">
              Thanks for subscribing! We&apos;ll email you as soon as features are ready.
            </div>
          )}
          {status === "duplicate" && (
            <div className="p-4 rounded-xl bg-[#EEF2FF] border border-[#2347D9]/25 text-[#2347D9] mb-6 text-sm">
              You are already on the early-access list. Thank you for your support!
            </div>
          )}
          {status === "error" && (
            <div className="p-4 rounded-xl bg-[#FEF1EE] border border-[#E85D3F]/30 text-[#D14B2E] mb-6 text-sm">
              {errorMessage}
            </div>
          )}

          <form onSubmit={handleSubscribe} className="flex flex-col sm:flex-row gap-3 max-w-lg mx-auto">
            <input
              required
              type="email"
              placeholder="Enter your email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
              className="flex-1 bg-[#F7F6F2] border border-[#E4E1D8] rounded-xl px-4 py-3 text-[#141824] placeholder-[#5A6275]/60 focus:outline-none focus:bg-white focus:border-[#2347D9] focus:ring-2 focus:ring-[#2347D9]/15 transition disabled:opacity-50 text-sm"
            />
            <button
              type="submit"
              disabled={loading}
              className="bg-[#2347D9] hover:bg-[#1B38B3] text-white font-semibold py-3 px-6 rounded-xl transition flex items-center justify-center gap-2 disabled:opacity-50 shadow-sm text-sm whitespace-nowrap"
            >
              {loading && <Loader2 className="animate-spin" size={16} />}
              {loading ? "Joining..." : "Notify Me"}
            </button>
          </form>
        </div>
      </div>
    </PublicLayout>
  );
}
