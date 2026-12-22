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
      <div className="min-h-screen bg-desk-grid flex flex-col items-center justify-center px-6 text-[#141824] text-center">
        <BrandLogo to="/" variant="lockup" size="md" className="mb-6" />
        <h2 className="font-serif text-2xl font-semibold mb-2">Invalid reset link</h2>
        <p className="text-sm text-[#5A6275] mb-6">This password reset link is invalid or expired.</p>
        <Link to="/forgot-password" className="text-sm font-semibold text-[#2347D9] hover:text-[#1B38B3]">
          Request a new one
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-desk-grid text-[#141824] flex flex-col items-center justify-center px-6">
      <div className="w-full max-w-md bg-white border border-[#E4E1D8] p-8 rounded-2xl shadow-paper-lg">
        <div className="mb-6 flex justify-center">
          <BrandLogo to="/" variant="lockup" size="md" />
        </div>
        <h1 className="font-serif text-2xl font-semibold text-[#141824] mb-2">Create new password</h1>
        <p className="text-sm text-[#5A6275] mb-6">Enter a strong new password below.</p>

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
            <label htmlFor="new-password" className="block text-xs font-medium text-[#5A6275] mb-1.5">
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
              className="w-full bg-[#F7F6F2] border border-[#E4E1D8] rounded-xl px-3.5 py-2.5 text-sm text-[#141824] placeholder-[#5A6275]/60 focus:bg-white focus:border-[#2347D9] focus:ring-2 focus:ring-[#2347D9]/15 outline-none transition"
            />
          </div>
          <button
            disabled={status === "loading" || status === "success"}
            className="w-full bg-[#2347D9] hover:bg-[#1B38B3] text-white font-semibold py-2.5 rounded-xl text-sm flex items-center justify-center gap-2 transition disabled:opacity-60 shadow-sm"
          >
            {status === "loading" && <Loader2 className="animate-spin" size={16} />}
            Reset password
          </button>
        </form>
      </div>
    </div>
  );
}
