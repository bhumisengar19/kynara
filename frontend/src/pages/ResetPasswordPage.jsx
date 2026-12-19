import { useState, useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import { Lock, ArrowRight, CheckCircle2, AlertTriangle, ArrowLeft } from "lucide-react";
import ThemeToggle from "../components/ThemeToggle";
import Background3D from "../components/Background3D";
import api from "../api/axios";

export default function ResetPasswordPage() {
  const { resetToken } = useParams();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const passwordChecks = useMemo(
    () => [
      { label: "8+ characters", ok: password.length >= 8 },
      { label: "Uppercase (A-Z)", ok: /[A-Z]/.test(password) },
      { label: "Lowercase (a-z)", ok: /[a-z]/.test(password) },
      { label: "Number (0-9)", ok: /[0-9]/.test(password) },
      { label: "Special char (!@#$...)", ok: /[^A-Za-z0-9]/.test(password) },
    ],
    [password]
  );

  const allChecksPassed = passwordChecks.every((c) => c.ok);
  const passwordsMatch = password && password === confirmPassword;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!allChecksPassed) {
      const failed = passwordChecks.find((c) => !c.ok);
      setError(`Password is too weak (missing: ${failed.label}).`);
      return;
    }

    if (!passwordsMatch) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      await api.put(`/auth/resetpassword/${resetToken}`, { password });
      setSuccess(true);
    } catch (err) {
      setError(err.response?.data?.message || "Invalid or expired reset token.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center relative overflow-hidden bg-slate-50 dark:bg-[#050507] transition-colors duration-700 p-4">
      <Background3D />

      <div className="absolute top-6 right-6 z-20">
        <ThemeToggle />
      </div>

      <div
        className="w-full max-w-md z-10 rounded-3xl p-8 bg-white/80 dark:bg-[#0d0d12]/80 backdrop-blur-2xl border border-slate-200 dark:border-white/10 shadow-2xl"
      >
        <div className="mb-6">
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Reset Password
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Create a strong new password for your Kynara.ai account.
          </p>
        </div>

        {success ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-start gap-3 text-sm">
              <CheckCircle2 size={20} className="shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">Password updated successfully!</div>
                <div className="opacity-85 mt-1">You can now sign in with your new password.</div>
              </div>
            </div>
            <Link
              to="/"
              className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition"
            >
              <ArrowLeft size={16} /> Back to Login
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div
                role="alert"
                className="p-3.5 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 flex items-start gap-2.5 text-xs font-medium"
              >
                <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="new-password" className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                New Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <input
                  id="new-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter strong password"
                  className="w-full pl-10 pr-4 py-3 rounded-2xl bg-slate-100/80 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white text-sm outline-none focus:border-indigo-500"
                />
              </div>
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-medium">
                {passwordChecks.map((check) => (
                  <span
                    key={check.label}
                    className={check.ok ? "text-emerald-500" : "text-slate-400 dark:text-slate-500"}
                  >
                    {check.ok ? "✓" : "•"} {check.label}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="confirm-password" className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Confirm Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <input
                  id="confirm-password"
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full pl-10 pr-4 py-3 rounded-2xl bg-slate-100/80 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white text-sm outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 transition"
            >
              {loading ? "Resetting..." : "Reset Password"}
              {!loading && <ArrowRight size={16} />}
            </button>

            <div className="text-center pt-2">
              <Link to="/" className="text-xs font-semibold text-indigo-500 hover:underline">
                Back to Login
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
