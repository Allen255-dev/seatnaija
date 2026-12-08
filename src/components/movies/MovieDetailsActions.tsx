"use client";

import { useState } from "react";
import { City, Movie } from "@/types";
import DialogModal from "@/components/ui/DialogModal";
import Poster from "./Poster";

export default function MovieDetailsActions({
  movie,
  cities,
}: {
  movie: Movie;
  cities: City[];
}) {
  const [infoOpen, setInfoOpen] = useState(false);
  const [alertOpen, setAlertOpen] = useState(false);
  const [form, setForm] = useState({ email: "", phone: "", citySlug: cities[0]?.slug ?? "" });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function subscribe(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/movies/${encodeURIComponent(movie.id)}/notify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not save alert.");
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save alert.");
    }
    setBusy(false);
  }

  return (
    <>
      <div className="mt-7 flex flex-wrap gap-3">
        {movie.status === "now-showing" ? (
          <a href="#showtimes" className="btn-primary">
            See showtimes
          </a>
        ) : (
          <button
            type="button"
            onClick={() => setAlertOpen(true)}
            className="btn-primary"
          >
            Notify me when tickets drop
          </button>
        )}
        <button
          type="button"
          onClick={() => setInfoOpen(true)}
          className="btn-secondary"
        >
          Cast &amp; release notes
        </button>
      </div>

      <DialogModal
        open={infoOpen}
        onClose={() => setInfoOpen(false)}
        title={`${movie.title} — Film notes`}
      >
        <div className="flex flex-col gap-5 sm:flex-row">
          <Poster movie={movie} size="md" className="w-32 shrink-0" />
          <div className="space-y-3 text-sm">
            {movie.tagline && (
              <p className="font-display text-base font-bold text-gold">{movie.tagline}</p>
            )}
            <p className="leading-relaxed text-white/80">{movie.synopsis}</p>
            {movie.director && (
              <p className="text-white/70">
                <span className="font-semibold text-white">Director:</span> {movie.director}
              </p>
            )}
            {movie.cast && movie.cast.length > 0 && (
              <p className="text-white/70">
                <span className="font-semibold text-white">Starring:</span> {movie.cast.join(", ")}
              </p>
            )}
            {movie.trailerNote && (
              <div className="rounded-xl border border-brand/30 bg-brand/10 p-3 text-xs text-brand">
                {movie.trailerNote}
              </div>
            )}
          </div>
        </div>
      </DialogModal>

      <DialogModal
        open={alertOpen}
        onClose={() => setAlertOpen(false)}
        title={`Release alert: ${movie.title}`}
      >
        {done ? (
          <div className="rounded-2xl border border-brand/40 bg-brand/10 p-5 text-center">
            <p className="font-display text-lg font-bold text-brand">You are on the list</p>
            <p className="mt-1 text-sm text-white/75">
              We will notify {form.email} as soon as showtimes open for {movie.title}.
            </p>
          </div>
        ) : (
          <form onSubmit={subscribe} className="space-y-4">
            <p className="text-sm text-white/70">
              Leave your email and city so we can alert you when tickets go on sale.
            </p>
            <div>
              <label htmlFor="alert-email" className="mb-1.5 block text-xs font-semibold text-white/75">
                Email address <span aria-hidden="true">*</span>
              </label>
              <input
                id="alert-email"
                type="email"
                required
                autoComplete="email"
                className="field"
                placeholder="you@example.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="alert-phone" className="mb-1.5 block text-xs font-semibold text-white/75">
                Phone / WhatsApp (optional)
              </label>
              <input
                id="alert-phone"
                type="tel"
                autoComplete="tel"
                className="field"
                placeholder="0803 000 0000"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="alert-city" className="mb-1.5 block text-xs font-semibold text-white/75">
                Preferred city
              </label>
              <select
                id="alert-city"
                className="field"
                value={form.citySlug}
                onChange={(e) => setForm({ ...form, citySlug: e.target.value })}
              >
                {cities.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            {error && (
              <p role="alert" className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm text-danger">
                {error}
              </p>
            )}
            <button type="submit" disabled={busy} className="btn-primary w-full">
              {busy ? "Saving alert..." : "Notify me"}
            </button>
          </form>
        )}
      </DialogModal>
    </>
  );
}
