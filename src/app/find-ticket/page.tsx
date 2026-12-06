"use client";

import { useState } from "react";
import Link from "next/link";
import TicketCard from "@/components/tickets/TicketCard";
import { Ticket } from "@/types";

export default function FindTicketPage() {
  const [form, setForm] = useState({ email: "", phone: "" });
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function search(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setTickets(null);
    try {
      const res = await fetch("/api/tickets/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not search. Please try again.");
      setTickets(data.tickets);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not search. Please try again.");
    }
    setLoading(false);
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-4xl font-bold">Find my ticket</h1>
      <p className="mt-1 text-white/60">
        No account needed. Enter the email and phone number you used at checkout.
      </p>

      <form onSubmit={search} className="glass mt-8 space-y-3 rounded-3xl p-6 sm:p-8">
        <input
          required
          type="email"
          className="field"
          placeholder="Email address"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
        <input
          required
          type="tel"
          className="field"
          placeholder="Phone number"
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
        />
        <button disabled={loading} className="btn-primary w-full">
          {loading ? "Searching..." : "Find my tickets"}
        </button>
        {error && (
          <p className="rounded-xl border border-gold/40 bg-gold/10 p-3 text-sm text-gold">
            {error}
          </p>
        )}
      </form>

      {tickets && tickets.length === 0 && (
        <p className="mt-6 rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-white/70">
          No tickets found for those details. Use exactly the same email and phone number you
          entered when you paid.
        </p>
      )}

      {tickets && tickets.length > 0 && (
        <div className="mt-8 space-y-5">
          {tickets.map((t) => (
            <div key={t.ref}>
              <TicketCard ticket={t} />
              <Link
                href={`/t/${t.ref}`}
                className="mt-2 inline-block text-sm font-semibold text-brand hover:underline"
              >
                Open shareable ticket link
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
