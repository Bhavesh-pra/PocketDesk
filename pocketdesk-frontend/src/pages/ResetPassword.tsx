import { useState, useContext } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import API from "../services/api";
import { AuthContext } from "../context/auth";
import BrandLogo from "../components/BrandLogo";

export default function ResetPassword() {
  const [password, setPassword] = useState("");
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const ctx = useContext(AuthContext);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      setStatus("error");
      setMessage("Invalid token.");
      return;
    }

    setStatus("loading");
    try {
      const res = await API.post(`/auth/reset-password/${token}`, { password });
      setStatus("success");
      setMessage("Password successfully reset! Logging you in...");
      if (ctx) {
        ctx.login(res.data.accessToken, res.data.email, res.data.role);
        setTimeout(() => navigate("/home"), 1500);
      }
    } catch (err) {
      setStatus("error");
      const error = err as { response?: { data?: { error?: string; message?: string; details?: string[] } } };
      const errorMsg = error.response?.data?.error || error.response?.data?.message || "Failed to reset password.";
      if (error.response?.data?.details) {
        setMessage(error.response.data.details.join(". "));
      } else {
        setMessage(errorMsg);
      }
    }
  };

  if (!token) {
    return (
      <div className="min-h-screen bg-[#0A0B0E] flex flex-col items-center justify-center px-6 text-[#F4F4F5] text-center">
        <BrandLogo to="/" variant="lockup" size="md" className="mb-6" />
        <h2 className="text-xl font-semibold mb-2">Invalid reset link</h2>
        <p className="text-sm text-[#9CA3AF] mb-6">This password reset link is invalid or expired.</p>
        <Link to="/forgot-password" className="text-sm font-medium text-[#E5A93C] hover:text-[#F0BA52]">
          Request a new one
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0A0B0E] text-[#F4F4F5] flex flex-col items-center justify-center px-6">
      <div className="w-full max-w-md bg-[#13151B] border border-white/[0.08] p-8 rounded-2xl shadow-2xl">
        <div className="mb-6 flex justify-center">
          <BrandLogo to="/" variant="lockup" size="md" />
        </div>
        <h1 className="text-2xl font-semibold text-[#F4F4F5] mb-2">Create new password</h1>
        <p className="text-sm text-[#9CA3AF] mb-6">Enter a strong new password below.</p>

        {status === "success" && (
          <div className="mb-6 p-3.5 rounded-xl bg-[#2EC4B6]/10 border border-[#2EC4B6]/30 text-[#2EC4B6] text-sm">
            {message}
          </div>
        )}
        {status === "error" && (
          <div className="mb-6 p-3.5 rounded-xl bg-[#DC4C4C]/10 border border-[#DC4C4C]/30 text-[#FCA5A5] text-sm">
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="new-password" className="block text-xs font-medium text-[#9CA3AF] mb-1.5">
              New password
            </label>
            <input
              id="new-password"
              required
              type="password"
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full bg-[#0A0B0E] border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-sm text-[#F4F4F5] placeholder-[#6B7280] focus:border-[#E5A93C] focus:ring-1 focus:ring-[#E5A93C] outline-none transition"
            />
          </div>
          <button
            disabled={status === "loading" || status === "success"}
            className="w-full bg-[#E5A93C] hover:bg-[#F0BA52] text-[#0A0B0E] font-semibold py-2.5 rounded-xl text-sm flex items-center justify-center gap-2 transition disabled:opacity-60"
          >
            {status === "loading" && <Loader2 className="animate-spin" size={16} />}
            Reset password
          </button>
        </form>
      </div>
    </div>
  );
}
