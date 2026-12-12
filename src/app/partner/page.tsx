"use client";

import { useState } from "react";
import Link from "next/link";

export default function PartnerPage() {
  const [form, setForm] = useState({
    cinema: "",
    city: "",
    address: "",
    name: "",
    phone: "",
    email: "",
  });
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!acceptedTerms) {
      setError("Please accept the Terms & Conditions to continue.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/partner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not send your details.");
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send your details.");
    }
    setLoading(false);
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [k]: e.target.value });

  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <h1 className="text-4xl font-bold">List your cinema</h1>
      <p className="mt-2 text-white/60">
        Sell tickets online, fill more seats, and scan guests in at the door. Leave your
        details and we will contact you.
      </p>

      {done ? (
        <div className="glass-strong mt-8 rounded-3xl p-8 text-center">
          <h2 className="text-2xl font-bold">Thank you</h2>
          <p className="mt-2 text-white/65">We received your details and will call you soon.</p>
        </div>
      ) : (
        <form onSubmit={submit} className="glass mt-8 space-y-3 rounded-3xl p-6 sm:p-8">
          <input required className="field" placeholder="Cinema name" value={form.cinema} onChange={set("cinema")} />
          <input required className="field" placeholder="City" value={form.city} onChange={set("city")} />
          <input required className="field" placeholder="Physical cinema address (for verification)" value={form.address} onChange={set("address")} />
          <input required className="field" placeholder="Your name" value={form.name} onChange={set("name")} />
          <input required type="tel" className="field" placeholder="Phone number" value={form.phone} onChange={set("phone")} />
          <input type="email" className="field" placeholder="Email (optional)" value={form.email} onChange={set("email")} />

          <div className="rounded-xl border border-white/10 bg-white/5 p-3.5 text-xs text-white/75">
            <p className="font-semibold text-white">Partner Plan: ₦25,000 / month</p>
            <p className="mt-1 text-white/60">
              Only verified, existing cinemas may sell tickets online. Includes door QR scanning,
              standing table box-office sales, and online seat maps.
            </p>
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 text-xs text-white/75">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-white/20 bg-white/10 accent-gold"
            />
            <span>
              I confirm this is an existing, verifiable cinema and agree to the{" "}
              <Link href="/terms" className="text-gold underline hover:text-gold/80">
                Terms &amp; Conditions
              </Link>{" "}
              (including the ₦25,000/month subscription).
            </span>
          </label>

          <button disabled={loading} className="btn-primary w-full">
            {loading ? "Sending..." : "Send my details"}
          </button>
          {error && (
            <p className="rounded-xl border border-gold/40 bg-gold/10 p-3 text-sm text-gold">
              {error}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
