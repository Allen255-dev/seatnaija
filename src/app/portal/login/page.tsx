"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function PortalLoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "claim">("login");
  const [loginForm, setLoginForm] = useState({ email: "", password: "" });
  const [claimForm, setClaimForm] = useState({
    email: "",
    cacNumber: "",
    name: "",
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submitLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/portal/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(loginForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not sign in.");
      if (data.staff?.role === "admin") {
        await fetch("/api/portal/logout", { method: "POST" });
        throw new Error(
          "Platform admin accounts cannot access cinema accounts. Please sign in at /admin/login."
        );
      }
      router.push("/portal");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
      setLoading(false);
    }
  }

  async function submitClaim(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (claimForm.password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (claimForm.password !== claimForm.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/portal/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: claimForm.email,
          cacNumber: claimForm.cacNumber,
          name: claimForm.name,
          password: claimForm.password,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not complete signup.");
      router.push("/portal");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete signup.");
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="glass-strong rounded-3xl p-6 sm:p-8">
        <div className="mb-5 flex gap-2 rounded-xl border border-white/10 bg-white/5 p-1">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError("");
            }}
            className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition ${
              mode === "login"
                ? "bg-gold text-ink"
                : "text-white/70 hover:text-white"
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("claim");
              setError("");
            }}
            className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition ${
              mode === "claim"
                ? "bg-gold text-ink"
                : "text-white/70 hover:text-white"
            }`}
          >
            Complete approved signup
          </button>
        </div>

        {mode === "login" ? (
          <>
            <h1 className="text-3xl font-bold">Cinema portal</h1>
            <p className="mt-1 text-sm text-white/60">
              Sign in to manage movies, showtimes, box-office sales, and door scanning.
            </p>

            <form onSubmit={submitLogin} className="mt-6 space-y-3">
              <input
                required
                type="email"
                autoComplete="username"
                className="field"
                placeholder="Email"
                value={loginForm.email}
                onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
              />
              <div className="relative">
                <input
                  required
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  className="field pr-16"
                  placeholder="Password"
                  value={loginForm.password}
                  onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-pressed={showPassword}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-xs font-medium text-white/65 hover:text-white"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
              <button disabled={loading} className="btn-primary w-full">
                {loading ? "Signing in..." : "Sign in"}
              </button>
            </form>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-bold">Complete approved signup</h1>
            <p className="mt-1 text-sm text-white/60">
              Already approved by SeatNaija? Enter your registered email and CAC number to create
              your password and access your portal.
            </p>

            <form onSubmit={submitClaim} className="mt-6 space-y-3">
              <input
                required
                type="email"
                autoComplete="email"
                className="field"
                placeholder="Approved account email"
                value={claimForm.email}
                onChange={(e) => setClaimForm({ ...claimForm, email: e.target.value })}
              />
              <input
                required
                type="text"
                autoCorrect="off"
                spellCheck={false}
                className="field uppercase"
                placeholder="CAC number (e.g. RC-123456)"
                value={claimForm.cacNumber}
                onChange={(e) => setClaimForm({ ...claimForm, cacNumber: e.target.value })}
              />
              <input
                required
                type="text"
                autoComplete="name"
                className="field"
                placeholder="Your full name"
                value={claimForm.name}
                onChange={(e) => setClaimForm({ ...claimForm, name: e.target.value })}
              />
              <div className="relative">
                <input
                  required
                  minLength={8}
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  className="field pr-16"
                  placeholder="Create password (min 8 characters)"
                  value={claimForm.password}
                  onChange={(e) => setClaimForm({ ...claimForm, password: e.target.value })}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-pressed={showPassword}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-xs font-medium text-white/65 hover:text-white"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
              <input
                required
                minLength={8}
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                className="field"
                placeholder="Confirm password"
                value={claimForm.confirmPassword}
                onChange={(e) => setClaimForm({ ...claimForm, confirmPassword: e.target.value })}
              />
              <button disabled={loading} className="btn-primary w-full">
                {loading ? "Setting up account..." : "Create Account & Sign In"}
              </button>
            </form>
          </>
        )}

        {error && (
          <p role="alert" className="mt-4 rounded-xl border border-gold/40 bg-gold/10 p-3 text-sm text-gold">
            {error}
          </p>
        )}

        <p className="mt-5 text-center text-xs text-white/55">
          New cinema?{" "}
          <Link href="/partner" className="text-gold underline hover:text-gold/80">
            List your cinema
          </Link>{" "}
          to apply for verification.
        </p>
      </div>
    </div>
  );
}
