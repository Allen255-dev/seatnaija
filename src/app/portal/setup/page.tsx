"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

type InviteInfo = {
  name: string;
  email: string;
  cinemaName: string;
  cinemaCity: string;
  roleLabel: string;
};

function SetupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const [invite, setInvite] = useState<InviteInfo | null>(null);
  const [loading, setLoading] = useState(Boolean(token));
  const [loadError, setLoadError] = useState(
    token ? "" : "No signup token was provided. Please use the link sent to your email."
  );

  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    let off = false;
    fetch(`/api/portal/setup?token=${encodeURIComponent(token)}`, { cache: "no-store" })
      .then(async (r) => {
        if (off) return;
        const d = await r.json();
        if (!r.ok) {
          setLoadError(d.error ?? "This signup link is invalid or expired.");
        } else {
          setInvite(d);
          setName(d.name ?? "");
        }
        setLoading(false);
      })
      .catch(() => {
        if (!off) {
          setLoadError("Could not verify your signup link. Please try again.");
          setLoading(false);
        }
      });
    return () => {
      off = true;
    };
  }, [token]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/portal/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, name, password }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "Could not complete your signup.");
      router.push("/portal");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete your signup.");
      setSubmitting(false);
    }
  }

  if (loading) {
    return <p className="py-20 text-center text-white/60">Verifying your signup link...</p>;
  }

  if (loadError || !invite) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="glass-strong rounded-3xl p-8 text-center">
          <h1 className="font-display text-2xl font-bold text-gold">Link Invalid or Expired</h1>
          <p className="mt-2 text-sm text-white/70">{loadError}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/portal/login" className="btn-primary">
              Go to Sign In
            </Link>
            <Link href="/partner" className="btn-ghost">
              Apply as a Partner
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="glass-strong rounded-3xl p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-brand">
          Approved Cinema Partner
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold">Complete your signup</h1>
        <p className="mt-2 text-sm text-white/65">
          Set up your <strong className="text-white">{invite.roleLabel}</strong> account for{" "}
          <strong className="text-white">{invite.cinemaName}</strong>
          {invite.cinemaCity ? ` (${invite.cinemaCity})` : ""}.
        </p>

        <form onSubmit={submit} className="mt-6 space-y-3">
          <div>
            <label htmlFor="setup-email" className="mb-1 block text-xs text-white/65">
              Account email
            </label>
            <input
              id="setup-email"
              type="email"
              value={invite.email}
              disabled
              className="field opacity-65"
            />
          </div>

          <div>
            <label htmlFor="setup-name" className="mb-1 block text-xs text-white/65">
              Full name
            </label>
            <input
              id="setup-name"
              type="text"
              required
              autoComplete="name"
              className="field"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="setup-password" className="mb-1 block text-xs text-white/65">
              Create password (min 8 characters)
            </label>
            <div className="relative">
              <input
                id="setup-password"
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                autoComplete="new-password"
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

          <div>
            <label htmlFor="setup-confirm" className="mb-1 block text-xs text-white/65">
              Confirm password
            </label>
            <input
              id="setup-confirm"
              type={showPassword ? "text" : "password"}
              required
              minLength={8}
              autoComplete="new-password"
              className="field"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>

          <button type="submit" disabled={submitting} className="btn-primary mt-2 w-full">
            {submitting ? "Creating account..." : "Create Account & Sign In"}
          </button>
        </form>

        {error && (
          <p role="alert" className="mt-4 rounded-xl border border-gold/40 bg-gold/10 p-3 text-sm text-gold">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

export default function PortalSetupPage() {
  return (
    <Suspense fallback={<p className="py-20 text-center text-white/60">Loading...</p>}>
      <SetupForm />
    </Suspense>
  );
}
