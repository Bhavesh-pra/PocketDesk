import { useState, useContext } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import API from "../services/api";
import { AuthContext } from "../context/auth";
import type { AuthResponse } from "../types/api";
import BrandLogo from "../components/BrandLogo";

export default function Signup() {
  const context = useContext(AuthContext);
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!context) return null;

  const { login } = context;

  const handleSignup = async () => {
    try {
      setError(null);
      setLoading(true);

      const res = await API.post<AuthResponse>("/auth/signup", {
        email,
        password,
      });

      login(res.data.accessToken, res.data.email, res.data.role);
      navigate("/home");
    } catch (err) {
      const error = err as { response?: { data?: { error?: string; message?: string; details?: string[] } } };
      const errorMsg = error.response?.data?.error || error.response?.data?.message || "Signup failed";
      if (error.response?.data?.details) {
        setError(error.response.data.details.join(". "));
      } else {
        setError(errorMsg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-desk-grid text-[#141824]">
      {/* Left — Editorial Cobalt Studio Panel */}
      <div className="hidden lg:flex flex-col justify-between bg-[#2347D9] text-white p-12 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-[#D4F358]/20 blur-3xl"
        />
        <BrandLogo to="/" variant="full" />
        <div className="max-w-md space-y-4 relative z-10">
          <p className="font-serif text-4xl font-semibold leading-tight">
            Set up your personal knowledge desk in under a minute.
          </p>
          <p className="text-white/80 text-sm leading-6">
            Upload PDFs, extract text from images, save video notes, and chat with citations.
          </p>
        </div>
        <p className="text-xs font-mono text-white/60">PocketDesk Workspace</p>
      </div>

      {/* Right — Form */}
      <div className="flex items-center justify-center py-12 px-4 sm:px-6">
        <div className="w-full max-w-md rounded-2xl bg-white border border-[#E4E1D8] p-8 shadow-paper-lg">
          <div className="flex flex-col items-center text-center">
            <div className="lg:hidden mb-5">
              <BrandLogo to="/" variant="full" />
            </div>
            <h1 className="font-serif text-3xl font-semibold tracking-tight text-[#141824]">
              Create your account
            </h1>
            <p className="mt-1.5 text-sm text-[#5A6275]">
              Start organizing PDFs, notes, and images in seconds.
            </p>
          </div>

          <form
            className="mt-7 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              handleSignup();
            }}
          >
            <div>
              <label htmlFor="email" className="block text-xs font-medium text-[#5A6275] mb-1.5">
                Email address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                className="w-full rounded-xl bg-[#F7F6F2] border border-[#E4E1D8] px-3.5 py-2.5 text-sm text-[#141824] placeholder-[#5A6275]/60 focus:outline-none focus:bg-white focus:border-[#2347D9] focus:ring-2 focus:ring-[#2347D9]/15 transition"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-medium text-[#5A6275] mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  className="w-full rounded-xl bg-[#F7F6F2] border border-[#E4E1D8] px-3.5 py-2.5 pr-10 text-sm text-[#141824] placeholder-[#5A6275]/60 focus:outline-none focus:bg-white focus:border-[#2347D9] focus:ring-2 focus:ring-[#2347D9]/15 transition"
                  placeholder="At least 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5A6275] hover:text-[#141824] transition-colors"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {error && (
              <div role="alert" className="rounded-xl bg-[#FEF1EE] border border-[#E85D3F]/30 px-3.5 py-2.5 text-sm text-[#D14B2E]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#2347D9] hover:bg-[#1B38B3] text-white font-semibold py-2.5 text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60 shadow-sm"
            >
              {loading && <Loader2 size={16} className="animate-spin" />}
              Create account
            </button>

            <p className="text-center text-sm text-[#5A6275] pt-2">
              Already have an account?{" "}
              <Link to="/login" className="font-semibold text-[#2347D9] hover:text-[#1B38B3] transition-colors">
                Sign in
              </Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
