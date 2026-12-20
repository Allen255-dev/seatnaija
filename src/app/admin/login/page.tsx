"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/portal/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "Invalid credentials.");
      if (d.staff?.role !== "admin") {
        await fetch("/api/portal/logout", { method: "POST" });
        throw new Error("This login is for a cinema partner. Use an admin account to open /admin.");
      }
      router.push("/admin");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="glass-strong rounded-3xl p-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-gold">
          SeatNaija Platform Owner
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold">Owner Console Sign In</h1>
        <p className="mt-2 text-sm text-white/60">
          Sign in with your SeatNaija <code className="text-gold">admin</code> account to monitor
          and control the entire platform.
        </p>

        <form onSubmit={submit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="admin-email" className="mb-1.5 block text-xs text-white/75">
              Admin email
            </label>
            <input
              id="admin-email"
              type="email"
              required
              autoComplete="username"
              className="field"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="admin-pass" className="mb-1.5 block text-xs text-white/75">
              Password
            </label>
            <div className="relative">
              <input
                id="admin-pass"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                className="field pr-16"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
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
          </div>

          {error && (
            <p role="alert" className="rounded-xl border border-gold/40 bg-gold/10 p-3 text-sm text-gold">
              {error}
            </p>
          )}

          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? "Signing in..." : "Sign in to Owner Console"}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-white/50">
          Cinema partner?{" "}
          <Link href="/portal/login" className="text-gold underline">
            Sign in at Cinema Portal
          </Link>
        </p>
      </div>
    </div>
  );
}
