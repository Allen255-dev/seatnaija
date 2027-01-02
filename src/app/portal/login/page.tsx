"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function PortalLoginPage() {
  const router = useRouter();
  const [loginForm, setLoginForm] = useState({ email: "", password: "" });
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

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="glass-strong rounded-3xl p-6 sm:p-8">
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
