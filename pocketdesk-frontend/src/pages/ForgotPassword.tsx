import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Loader2 } from "lucide-react";
import API from "../services/api";
import BrandLogo from "../components/BrandLogo";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("loading");
    try {
      const res = await API.post("/auth/forgot-password", { email });
      setStatus("success");
      setMessage(res.data.message || "Password reset email sent.");
    } catch (err) {
      setStatus("error");
      const error = err as { response?: { data?: { error?: string; message?: string } } };
      setMessage(error.response?.data?.error || error.response?.data?.message || "Failed to send reset link.");
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0B0E] text-[#F4F4F5] flex flex-col items-center justify-center px-6">
      <div className="w-full max-w-md bg-[#13151B] border border-white/[0.08] p-8 rounded-2xl shadow-2xl">
        <div className="mb-6 flex justify-center">
          <BrandLogo to="/" variant="lockup" size="md" />
        </div>
        <h1 className="text-2xl font-semibold text-[#F4F4F5] mb-2">Reset password</h1>
        <p className="text-sm text-[#9CA3AF] mb-6">
          Enter your email and we&apos;ll send you a link to reset your password.
        </p>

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
            <label htmlFor="reset-email" className="block text-xs font-medium text-[#9CA3AF] mb-1.5">
              Email address
            </label>
            <input
              id="reset-email"
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full bg-[#0A0B0E] border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-sm text-[#F4F4F5] placeholder-[#6B7280] focus:border-[#E5A93C] focus:ring-1 focus:ring-[#E5A93C] outline-none transition"
            />
          </div>
          <button
            disabled={status === "loading"}
            className="w-full bg-[#E5A93C] hover:bg-[#F0BA52] text-[#0A0B0E] font-semibold py-2.5 rounded-xl text-sm flex items-center justify-center gap-2 transition disabled:opacity-60"
          >
            {status === "loading" && <Loader2 className="animate-spin" size={16} />}
            Send reset link
          </button>
        </form>

        <div className="mt-6 text-center">
          <Link to="/login" className="inline-flex items-center gap-2 text-sm text-[#9CA3AF] hover:text-[#F4F4F5] transition">
            <ArrowLeft size={15} /> Back to sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
