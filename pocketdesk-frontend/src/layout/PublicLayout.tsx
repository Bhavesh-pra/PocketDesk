import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import BrandLogo from "../components/BrandLogo";

const navLinks = [
  { to: "/features", label: "Features" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
  { to: "/coming-soon", label: "Roadmap" },
];

export default function PublicLayout({ children }: { children: ReactNode }) {
  const location = useLocation();

  return (
    <div className="min-h-screen bg-[#0A0B0E] text-[#F4F4F5] flex flex-col">
      {/* Sticky Glass Header */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#0A0B0E]/80 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-5 sm:px-10 h-16 flex items-center justify-between gap-4">
          <BrandLogo to="/" size="md" />

          <nav className="hidden md:flex items-center gap-7 text-sm">
            {navLinks.map((link) => {
              const active = location.pathname === link.to;
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  className={`transition-colors ${
                    active ? "text-[#E5A93C] font-medium" : "text-[#9CA3AF] hover:text-[#F4F4F5]"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 text-sm">
            <Link
              to="/login"
              className="rounded-lg border border-white/[0.1] bg-[#13151B] px-4 py-2 text-[#F4F4F5] hover:bg-[#1B1E26] transition-colors"
            >
              Log in
            </Link>
            <Link
              to="/signup"
              className="rounded-lg bg-[#E5A93C] px-4 py-2 font-semibold text-[#0A0B0E] hover:bg-[#F0BA52] transition-colors shadow-sm"
            >
              Start for free
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Unified Footer */}
      <footer className="border-t border-white/[0.08] bg-[#0A0B0E]">
        <div className="mx-auto max-w-7xl px-5 sm:px-10 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm text-[#9CA3AF]">
          <div className="flex items-center gap-3">
            <BrandLogo to="/" variant="icon" size="sm" />
            <span>PocketDesk — AI document workspace</span>
          </div>
          <div className="flex flex-wrap gap-6">
            {navLinks.map((link) => (
              <Link key={link.to} to={link.to} className="hover:text-[#F4F4F5] transition-colors">
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
