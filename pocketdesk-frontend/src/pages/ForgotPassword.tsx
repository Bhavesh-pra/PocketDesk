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
    <div className="min-h-screen bg-desk-grid text-[#141824] flex flex-col items-center justify-center px-6">
      <div className="w-full max-w-md bg-white border border-[#E4E1D8] p-8 rounded-2xl shadow-paper-lg">
        <div className="mb-6 flex justify-center">
          <BrandLogo to="/" variant="lockup" size="md" />
        </div>
        <h1 className="font-serif text-2xl font-semibold text-[#141824] mb-2">Reset password</h1>
        <p className="text-sm text-[#5A6275] mb-6">
          Enter your email and we&apos;ll send you a link to reset your password.
        </p>

        {status === "success" && (
          <div className="mb-6 p-3.5 rounded-xl bg-[#ECFDF5] border border-[#0F766E]/25 text-[#0F766E] text-sm">
            {message}
          </div>
        )}
        {status === "error" && (
          <div className="mb-6 p-3.5 rounded-xl bg-[#FEF1EE] border border-[#E85D3F]/30 text-[#D14B2E] text-sm">
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="reset-email" className="block text-xs font-medium text-[#5A6275] mb-1.5">
              Email address
            </label>
            <input
              id="reset-email"
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full bg-[#F7F6F2] border border-[#E4E1D8] rounded-xl px-3.5 py-2.5 text-sm text-[#141824] placeholder-[#5A6275]/60 focus:bg-white focus:border-[#2347D9] focus:ring-2 focus:ring-[#2347D9]/15 outline-none transition"
            />
          </div>
          <button
            disabled={status === "loading"}
            className="w-full bg-[#2347D9] hover:bg-[#1B38B3] text-white font-semibold py-2.5 rounded-xl text-sm flex items-center justify-center gap-2 transition disabled:opacity-60 shadow-sm"
          >
            {status === "loading" && <Loader2 className="animate-spin" size={16} />}
            Send reset link
          </button>
        </form>

        <div className="mt-6 text-center">
          <Link to="/login" className="inline-flex items-center gap-2 text-sm text-[#5A6275] hover:text-[#141824] transition">
            <ArrowLeft size={15} /> Back to sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
