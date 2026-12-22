import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { Moon, Sun } from "lucide-react";
import BrandLogo from "../components/BrandLogo";
import { useTheme } from "../context/ThemeContext";

const navLinks = [
  { to: "/features", label: "Features" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
  { to: "/coming-soon", label: "Roadmap" },
];

export default function PublicLayout({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen bg-desk-grid text-[#141824] flex flex-col">
      {/* Sticky Frosted Vellum Header */}
      <header className="sticky top-0 z-40 border-b border-[#E4E1D8] bg-[#F7F6F2]/85 backdrop-blur-md">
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
                    active
                      ? "text-[#2347D9] font-semibold"
                      : "text-[#5A6275] hover:text-[#141824]"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 text-sm">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to Vellum light mode" : "Switch to Midnight Drafting Table dark mode"}
              title={theme === "dark" ? "Daylight Vellum" : "Midnight Drafting Table"}
              className="p-2 rounded-xl border border-[#E4E1D8] bg-white text-[#5A6275] hover:text-[#141824] transition-colors shadow-sm"
            >
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <Link
              to="/login"
              className="rounded-xl border border-[#E4E1D8] bg-white px-4 py-2 font-medium text-[#141824] hover:bg-[#EFECE4]/60 transition-colors shadow-sm"
            >
              Log in
            </Link>
            <Link
              to="/signup"
              className="rounded-xl bg-[#2347D9] px-4 py-2 font-semibold text-white hover:bg-[#1B38B3] transition-colors shadow-sm"
            >
              Start for free
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Unified Footer */}
      <footer className="border-t border-[#E4E1D8] bg-[#EFECE4]/50">
        <div className="mx-auto max-w-7xl px-5 sm:px-10 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm text-[#5A6275]">
          <div className="flex items-center gap-3">
            <BrandLogo to="/" variant="icon" size="sm" />
            <span>PocketDesk — AI document workspace</span>
          </div>
          <div className="flex flex-wrap gap-6">
            {navLinks.map((link) => (
              <Link key={link.to} to={link.to} className="hover:text-[#141824] transition-colors">
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
