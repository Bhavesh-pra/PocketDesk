import { motion } from "framer-motion";
import { useState } from "react";
import { Mail, Phone, Loader2, Plus, Minus, Github, Disc, Twitter, Linkedin } from "lucide-react";
import API from "../services/api";
import PublicLayout from "../layout/PublicLayout";

interface FAQItem {
  question: string;
  answer: string;
}

export default function Contact() {
  const [formData, setFormData] = useState({ name: "", email: "", message: "" });
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);

  const toggleFaq = (index: number) => {
    setOpenFaqIndex(openFaqIndex === index ? null : index);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setStatus("idle");
    try {
      await API.post("/contact", formData);
      setStatus("success");
      setFormData({ name: "", email: "", message: "" });
    } catch {
      setStatus("error");
    } finally {
      setLoading(false);
    }
  };

  const faqs: FAQItem[] = [
    {
      question: "Is PocketDesk free to use?",
      answer: "Yes! The core capabilities of PocketDesk—including basic PDF indexing, image OCR albums, and note-taking—are free. We also offer a Premium tier with unlimited AI questions, larger document upload limits, and dedicated GPU speeds.",
    },
    {
      question: "How is my personal data secured?",
      answer: "Privacy is a fundamental principle of PocketDesk. All files are encrypted during upload and stored in isolated sandbox storage. Furthermore, we never use your private workspace data, notes, or uploaded PDFs to train public foundation models.",
    },
    {
      question: "What document types do you support?",
      answer: "We support PDF documents, general image uploads (PNG, JPG, WebP) for text extraction, and YouTube video URLs for AI summaries. We plan to support Markdown, Word documents (.docx), and Google Drive integrations in future updates.",
    },
    {
      question: "Can I collaborate with other users?",
      answer: "We are actively developing real-time collaboration tools. You will soon be able to share folders, comment on annotated documents, and chat with files together. You can track this on our Roadmap page.",
    },
  ];

  return (
    <PublicLayout>
      <div className="max-w-5xl mx-auto px-5 sm:px-10 py-14 md:py-20">
        <div className="flex flex-col lg:flex-row gap-14 mb-20">
          {/* Left Column */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 28 }}
            className="flex-1"
          >
            <h1 className="font-serif text-4xl md:text-5xl font-semibold text-[#141824] mb-5 tracking-tight leading-tight">
              Get in touch
            </h1>
            <p className="text-base text-[#5A6275] mb-8 max-w-md leading-relaxed">
              Have questions, feedback, or need help? Send us a message or reach out via email or social channels. We typically reply within 24 hours.
            </p>

            <div className="space-y-5 mb-10">
              <div className="flex items-center gap-4">
                <div className="w-11 h-11 rounded-xl bg-[#EEF2FF] text-[#2347D9] flex items-center justify-center shrink-0">
                  <Mail size={20} />
                </div>
                <div>
                  <p className="text-xs font-mono text-[#5A6275]">Email us at</p>
                  <p className="text-base font-semibold text-[#141824] select-all">pocketdesk3@gmail.com</p>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="w-11 h-11 rounded-xl bg-[#ECFDF5] text-[#0F766E] flex items-center justify-center shrink-0">
                  <Phone size={20} />
                </div>
                <div>
                  <p className="text-xs font-mono text-[#5A6275]">WhatsApp / Call</p>
                  <p className="text-base font-semibold text-[#141824] select-all">7276186976</p>
                </div>
              </div>
            </div>

            <div>
              <p className="text-xs font-mono text-[#5A6275] mb-3">Community</p>
              <div className="flex items-center gap-3">
                {[
                  { href: "https://github.com", Icon: Github },
                  { href: "https://discord.com", Icon: Disc },
                  { href: "https://twitter.com", Icon: Twitter },
                  { href: "https://linkedin.com", Icon: Linkedin },
                ].map(({ href, Icon }) => (
                  <a
                    key={href}
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    className="w-10 h-10 rounded-xl bg-white border border-[#E4E1D8] flex items-center justify-center text-[#5A6275] hover:text-[#2347D9] hover:border-[#2347D9]/40 transition shadow-sm"
                  >
                    <Icon size={18} />
                  </a>
                ))}
              </div>
            </div>
          </motion.div>

          {/* Right Column: Form */}
          <div className="flex-1 bg-white border border-[#E4E1D8] p-8 rounded-2xl shadow-paper-lg">
            <h2 className="font-serif text-2xl font-semibold text-[#141824] mb-6">Send a Message</h2>

            {status === "success" && (
              <div className="mb-6 p-4 rounded-xl bg-[#ECFDF5] border border-[#0F766E]/25 text-[#0F766E] text-sm">
                Message sent successfully! We&apos;ll get back to you soon.
              </div>
            )}
            {status === "error" && (
              <div className="mb-6 p-4 rounded-xl bg-[#FEF1EE] border border-[#E85D3F]/30 text-[#D14B2E] text-sm">
                Failed to send message. Please check your inputs or email us directly.
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#5A6275] mb-1.5">Your Name</label>
                <input
                  required
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  disabled={loading}
                  className="w-full bg-[#F7F6F2] border border-[#E4E1D8] rounded-xl px-4 py-2.5 text-[#141824] placeholder-[#5A6275]/60 focus:outline-none focus:bg-white focus:border-[#2347D9] focus:ring-2 focus:ring-[#2347D9]/15 transition disabled:opacity-50 text-sm"
                  placeholder="John Doe"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5A6275] mb-1.5">Your Email</label>
                <input
                  required
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  disabled={loading}
                  className="w-full bg-[#F7F6F2] border border-[#E4E1D8] rounded-xl px-4 py-2.5 text-[#141824] placeholder-[#5A6275]/60 focus:outline-none focus:bg-white focus:border-[#2347D9] focus:ring-2 focus:ring-[#2347D9]/15 transition disabled:opacity-50 text-sm"
                  placeholder="john@example.com"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5A6275] mb-1.5">Message</label>
                <textarea
                  required
                  rows={4}
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  disabled={loading}
                  className="w-full bg-[#F7F6F2] border border-[#E4E1D8] rounded-xl px-4 py-2.5 text-[#141824] placeholder-[#5A6275]/60 focus:outline-none focus:bg-white focus:border-[#2347D9] focus:ring-2 focus:ring-[#2347D9]/15 transition resize-none disabled:opacity-50 text-sm"
                  placeholder="How can we help you..."
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#2347D9] hover:bg-[#1B38B3] text-white font-semibold py-3 rounded-xl transition flex items-center justify-center gap-2 disabled:opacity-50 shadow-sm text-sm"
              >
                {loading && <Loader2 className="animate-spin" size={16} />}
                {loading ? "Sending Message..." : "Send Message"}
              </button>
            </form>
          </div>
        </div>

        {/* FAQs Section */}
        <div className="max-w-4xl mx-auto">
          <div className="mb-8">
            <h2 className="font-serif text-2xl md:text-3xl font-semibold text-[#141824] mb-2">
              Frequently Asked Questions
            </h2>
            <p className="text-[#5A6275] text-sm md:text-base">
              Find answers to common questions about PocketDesk billing, privacy, and functionality.
            </p>
          </div>

          <div className="space-y-3">
            {faqs.map((faq, i) => {
              const isOpen = openFaqIndex === i;
              return (
                <div
                  key={i}
                  className="border border-[#E4E1D8] bg-white rounded-xl overflow-hidden shadow-paper"
                >
                  <button
                    onClick={() => toggleFaq(i)}
                    className="w-full flex items-center justify-between p-5 text-left font-semibold text-[#141824] hover:bg-[#F7F6F2]/60 transition-colors"
                  >
                    <span className="text-sm md:text-base">{faq.question}</span>
                    <span className="text-[#5A6275] shrink-0 ml-4">
                      {isOpen ? <Minus size={18} /> : <Plus size={18} />}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="border-t border-[#E4E1D8] bg-[#F7F6F2]/50 p-5 text-sm leading-relaxed text-[#5A6275]">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
