import { motion } from "framer-motion";
import { Shield, Eye, Flame, Github, Linkedin, Twitter } from "lucide-react";
import PublicLayout from "../layout/PublicLayout";

interface TeamMember {
  name: string;
  role: string;
  bio: string;
  github?: string;
  linkedin?: string;
  twitter?: string;
}

export default function About() {
  const stats = [
    { value: "50K+", label: "Active Mindspaces" },
    { value: "15M+", label: "Indexed Pages" },
    { value: "99.99%", label: "Uptime SLA" },
    { value: "4.9 ★", label: "User Satisfaction" },
  ];

  const values = [
    {
      icon: <Shield className="text-[#2347D9]" size={22} />,
      bg: "bg-[#EEF2FF]",
      title: "Privacy First",
      desc: "Your data is your own. We encrypt document storage and secure your vectors so that your personal brain remains private by design.",
    },
    {
      icon: <Eye className="text-[#0F766E]" size={22} />,
      bg: "bg-[#ECFDF5]",
      title: "Extreme Clarity",
      desc: "We build layouts that filter noise. PocketDesk focuses on presenting insights concisely without cluttering your digital workspace.",
    },
    {
      icon: <Flame className="text-[#E85D3F]" size={22} />,
      bg: "bg-[#FEF1EE]",
      title: "Unyielding Innovation",
      desc: "We integrate next-gen AI pipelines, OCR capabilities, and custom RAG engines directly into your daily workspace tools.",
    },
  ];

  const team: TeamMember[] = [
    {
      name: "Bhavesh Prajapati",
      role: "Founder & Lead Architect",
      bio: "Software developer passionate about engineering high-performance AI productivity tools and human-centered design.",
      github: "https://github.com/Bhavesh-pra/",
      linkedin: "https://linkedin.com",
      twitter: "https://twitter.com",
    },
    {
      name: "Aria Sterling",
      role: "RAG & NLP Engineer",
      bio: "Specialist in indexing pipelines, vector embeddings, and refining context extraction models for precise semantic search.",
      github: "https://github.com",
      linkedin: "https://linkedin.com",
    },
  ];

  return (
    <PublicLayout>
      <div className="max-w-5xl mx-auto px-5 sm:px-10 py-14 md:py-20">
        {/* Hero Section */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 28 }}
          className="max-w-3xl mb-14"
        >
          <h1 className="font-serif text-4xl md:text-6xl font-semibold text-[#141824] mb-6 tracking-tight leading-tight">
            Our mission is to unify{" "}
            <span className="text-[#2347D9]">human knowledge</span>
          </h1>
          <p className="text-lg text-[#5A6275] leading-relaxed">
            PocketDesk was created with one simple mission: to compile the fragmented tools we use every day to learn, remember, and organize information into a cohesive, intelligent second brain.
          </p>
        </motion.div>

        {/* Stats Section */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 p-8 rounded-2xl bg-white border border-[#E4E1D8] shadow-paper mb-20">
          {stats.map((stat, i) => (
            <div key={i} className="text-center">
              <p className="font-serif text-3xl md:text-4xl font-semibold text-[#2347D9] mb-1">
                {stat.value}
              </p>
              <p className="text-xs font-mono text-[#5A6275] uppercase tracking-wider">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* Story & Vision */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 mb-20 items-center">
          <div>
            <h2 className="font-serif text-2xl md:text-3xl font-semibold text-[#141824] mb-5">
              Why PocketDesk?
            </h2>
            <div className="space-y-4 text-[#5A6275] leading-relaxed text-sm md:text-base">
              <p>
                In an era where we consume millions of words in PDFs, capture thousands of screenshots, watch hours of lecture videos, and draft endless quick thoughts, the context gets lost. Search becomes a chore.
              </p>
              <p>
                We believe that Artificial Intelligence shouldn&apos;t merely be a side panel in a browser. It should be deeply integrated within your personal files.
              </p>
              <p>
                PocketDesk connects notes, folders, and images into a single vector database, using optimized Retrieval-Augmented Generation (RAG) to instantly recall knowledge.
              </p>
            </div>
          </div>

          <div className="p-8 rounded-2xl bg-white border border-[#E4E1D8] border-t-4 border-t-[#2347D9] shadow-paper">
            <h3 className="font-serif text-2xl font-semibold text-[#141824] mb-3">Our Vision</h3>
            <p className="text-[#5A6275] leading-relaxed text-sm md:text-base mb-5">
              We want to empower students, researchers, developers, and writers to build digital systems of record that grow with them throughout their lifetime.
            </p>
            <div className="h-1 w-16 bg-[#D4F358] rounded-full" />
          </div>
        </div>

        {/* Core Values */}
        <div className="mb-20">
          <div className="mb-10">
            <h2 className="font-serif text-2xl md:text-3xl font-semibold text-[#141824] mb-2">
              Our Core Principles
            </h2>
            <p className="text-[#5A6275] text-sm md:text-base">
              The beliefs that drive our engineering and product design choices.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {values.map((val, i) => (
              <div key={i} className="p-6 rounded-xl bg-white border border-[#E4E1D8] shadow-paper">
                <div className={`w-11 h-11 rounded-xl ${val.bg} flex items-center justify-center mb-5`}>
                  {val.icon}
                </div>
                <h3 className="text-base font-semibold text-[#141824] mb-2">{val.title}</h3>
                <p className="text-[#5A6275] text-sm leading-relaxed">{val.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Team Section */}
        <div>
          <div className="mb-10">
            <h2 className="font-serif text-2xl md:text-3xl font-semibold text-[#141824] mb-2">
              Meet the Builders
            </h2>
            <p className="text-[#5A6275] text-sm md:text-base">
              We are a small team committed to crafting clear and capable tools.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {team.map((member, i) => (
              <div
                key={i}
                className="p-6 rounded-xl bg-white border border-[#E4E1D8] shadow-paper flex flex-col sm:flex-row gap-5"
              >
                <div className="w-16 h-16 rounded-full bg-[#EEF2FF] border border-[#2347D9]/20 shrink-0 flex items-center justify-center text-lg font-serif font-semibold text-[#2347D9]">
                  {member.name.split(" ").map((n) => n[0]).join("")}
                </div>

                <div className="flex-1">
                  <h3 className="text-base font-semibold text-[#141824]">{member.name}</h3>
                  <p className="text-xs font-mono text-[#2347D9] mb-2.5">{member.role}</p>
                  <p className="text-[#5A6275] text-sm leading-relaxed mb-4">{member.bio}</p>

                  <div className="flex items-center gap-4 text-[#5A6275]">
                    {member.github && (
                      <a href={member.github} target="_blank" rel="noreferrer" className="hover:text-[#141824] transition">
                        <Github size={16} />
                      </a>
                    )}
                    {member.linkedin && (
                      <a href={member.linkedin} target="_blank" rel="noreferrer" className="hover:text-[#141824] transition">
                        <Linkedin size={16} />
                      </a>
                    )}
                    {member.twitter && (
                      <a href={member.twitter} target="_blank" rel="noreferrer" className="hover:text-[#141824] transition">
                        <Twitter size={16} />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
