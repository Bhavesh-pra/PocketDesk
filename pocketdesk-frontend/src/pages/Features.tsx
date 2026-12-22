import { motion } from "framer-motion";
import { CheckCircle2 } from "lucide-react";
import PublicLayout from "../layout/PublicLayout";

export default function Features() {
  const deepFeatures = [
    "Chat with any PDF document to extract key insights instantly.",
    "Perform optical character recognition (OCR) on images in your albums.",
    "Track daily habits and cross out todos with our robust task manager.",
    "Get AI-generated summaries from YouTube videos seamlessly.",
    "Built-in RAG pipeline ensuring accurate answers strictly from your context.",
    "Organized album views for intuitive image grouping.",
  ];

  return (
    <PublicLayout>
      <div className="mx-auto max-w-4xl px-5 sm:px-10 py-14 md:py-20">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 28 }}
        >
          <h1 className="font-serif text-4xl md:text-5xl font-semibold tracking-tight text-[#141824] mb-4">
            Features overview
          </h1>
          <p className="text-lg text-[#5A6275] mb-12 max-w-2xl">
            Deep dive into exactly what PocketDesk can do for your workflow.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {deepFeatures.map((f, i) => (
              <div
                key={i}
                className="flex items-start gap-4 p-6 bg-white border border-[#E4E1D8] rounded-xl shadow-paper"
              >
                <CheckCircle2 className="text-[#0F766E] shrink-0 mt-0.5" size={20} />
                <p className="text-[#141824]/90 leading-relaxed text-sm">{f}</p>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </PublicLayout>
  );
}
