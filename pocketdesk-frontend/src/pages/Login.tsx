import { useState, useContext } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import API from "../services/api";
import { AuthContext } from "../context/auth";
import type { AuthResponse } from "../types/api";
import BrandLogo from "../components/BrandLogo";

export default function Login() {
  const context = useContext(AuthContext);
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!context) return null;

  const { login } = context;

  const handleLogin = async () => {
    try {
      setError(null);
      setLoading(true);

      const res = await API.post<AuthResponse>("/auth/login", {
        email,
        password,
      });

      login(res.data.accessToken, res.data.email, res.data.role);

      if (res.data.role === "admin") {
        navigate("/admin");
      } else {
        navigate("/home");
      }
    } catch (err) {
      const error = err as { response?: { data?: { error?: string; message?: string; details?: string[] } } };
      const errorMsg = error.response?.data?.error || error.response?.data?.message || "Login failed";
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
    <div className="min-h-screen flex items-center justify-center bg-[#0A0B0E] text-[#F4F4F5] py-12 px-4 sm:px-6">
      <div className="w-full max-w-md rounded-2xl bg-[#13151B] border border-white/[0.08] p-8 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          <BrandLogo to="/" variant="full" className="mb-5" />
          <h1 className="text-2xl font-semibold tracking-tight text-[#F4F4F5]">
            Sign in to your desk
          </h1>
          <p className="mt-1.5 text-sm text-[#9CA3AF]">
            Welcome back. Enter your details to continue.
          </p>
        </div>

        <form
          className="mt-7 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            handleLogin();
          }}
        >
          <div>
            <label htmlFor="email" className="block text-xs font-medium text-[#9CA3AF] mb-1.5">
              Email address
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              className="w-full rounded-xl bg-[#0A0B0E] border border-white/[0.1] px-3.5 py-2.5 text-sm text-[#F4F4F5] placeholder-[#6B7280] focus:outline-none focus:border-[#E5A93C] focus:ring-1 focus:ring-[#E5A93C] transition"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="password" className="block text-xs font-medium text-[#9CA3AF]">
                Password
              </label>
              <Link
                to="/forgot-password"
                className="text-xs text-[#E5A93C] hover:text-[#F0BA52] transition-colors"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                className="w-full rounded-xl bg-[#0A0B0E] border border-white/[0.1] px-3.5 py-2.5 pr-10 text-sm text-[#F4F4F5] placeholder-[#6B7280] focus:outline-none focus:border-[#E5A93C] focus:ring-1 focus:ring-[#E5A93C] transition"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#F4F4F5] transition-colors"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {error && (
            <div role="alert" className="rounded-xl bg-[#DC4C4C]/10 border border-[#DC4C4C]/30 px-3.5 py-2.5 text-sm text-[#FCA5A5]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#E5A93C] hover:bg-[#F0BA52] text-[#0A0B0E] font-semibold py-2.5 text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {loading && <Loader2 size={16} className="animate-spin" />}
            Sign in
          </button>

          <p className="text-center text-sm text-[#9CA3AF] pt-2">
            Don&apos;t have an account?{" "}
            <Link to="/signup" className="font-medium text-[#E5A93C] hover:text-[#F0BA52] transition-colors">
              Sign up
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
