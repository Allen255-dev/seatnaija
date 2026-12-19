"use client";

import { useState } from "react";
import Link from "next/link";
import { Movie, Showtime } from "@/types";
import Poster from "@/components/movies/Poster";
import DialogModal from "@/components/ui/DialogModal";
import { formatNaira } from "@/utils/formatNaira";
import { displayTicketPrice } from "@/lib/pricing";

type QuickShow = Showtime & { cinemaName: string; city: string };

export default function FeaturedShowcase({
  movies,
  quickShowsByMovie,
}: {
  movies: Movie[];
  quickShowsByMovie: Record<string, QuickShow[]>;
}) {
  const [index, setIndex] = useState(0);
  const [previewOpen, setPreviewOpen] = useState(false);

  if (movies.length === 0) return null;
  const current = movies[index % movies.length];
  const shows = quickShowsByMovie[current.id] ?? [];

  return (
    <div className="relative">
      <div className="pointer-events-none absolute -inset-6 rounded-full bg-brand/12 blur-3xl" />
      <div className="glass-strong relative rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row">
          <Poster
            movie={current}
            size="lg"
            priority={index === 0}
            className="mx-auto w-40 shrink-0 sm:mx-0 sm:w-44"
          />
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex items-center justify-between gap-2">
              <span className="w-fit rounded-full bg-gold/15 px-3 py-1 text-xs font-semibold text-gold">
                Featured pick
              </span>
              {movies.length > 1 && (
                <div className="flex items-center gap-1.5" role="group" aria-label="Switch featured movie">
                  {movies.map((m, i) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setIndex(i)}
                      aria-label={`Show ${m.title}`}
                      aria-pressed={i === index}
                      className={`h-2 rounded-full transition-all ${
                        i === index ? "w-6 bg-brand" : "w-2 bg-white/25 hover:bg-white/50"
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>

            <h2 className="mt-3 text-2xl font-bold sm:text-3xl">{current.title}</h2>
            <p className="mt-1 text-sm text-white/60">
              {current.genres.join(", ")} • {current.duration} min • Rated {current.rating}
            </p>
            {current.tagline && (
              <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-brand/90">
                {current.tagline}
              </p>
            )}
            <p className="mt-2.5 text-sm leading-relaxed text-white/75">{current.synopsis}</p>

            {shows.length > 0 && (
              <div className="mt-4">
                <p className="text-xs font-semibold text-white/55">Next shows today</p>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {shows.slice(0, 3).map((s) => (
                    <Link
                      key={s.id}
                      href={`/booking/${s.id}`}
                      className="rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs transition hover:border-brand/50 hover:bg-brand/10"
                    >
                      <span className="font-bold text-white">{s.time}</span>
                      <span className="ml-1.5 text-white/55">{s.city}</span>
                      <span className="ml-1.5 font-semibold text-gold">{formatNaira(displayTicketPrice(s.price))}</span>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-auto flex flex-wrap gap-2 pt-5">
              <Link href={`/movies/${current.id}`} className="btn-primary btn-sm">
                Get tickets
              </Link>
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                className="chip"
              >
                Cast &amp; details
              </button>
            </div>
          </div>
        </div>
      </div>

      <DialogModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={current.title}
      >
        <div className="flex flex-col gap-5 sm:flex-row">
          <Poster movie={current} size="md" className="w-36 shrink-0" />
          <div className="space-y-3 text-sm">
            <div className="flex flex-wrap gap-2">
              <span className="rounded-full bg-gold px-2.5 py-0.5 text-xs font-bold text-ink">
                {current.rating}
              </span>
              <span className="rounded-full border border-white/15 px-2.5 py-0.5 text-xs text-white/80">
                {current.duration} min
              </span>
              <span className="rounded-full border border-white/15 px-2.5 py-0.5 text-xs text-white/80">
                {current.language}
              </span>
            </div>
            <p className="leading-relaxed text-white/80">{current.synopsis}</p>
            {current.director && (
              <p className="text-white/65">
                <span className="font-semibold text-white">Director:</span> {current.director}
              </p>
            )}
            {current.cast && current.cast.length > 0 && (
              <p className="text-white/65">
                <span className="font-semibold text-white">Cast:</span> {current.cast.join(", ")}
              </p>
            )}
            {current.trailerNote && (
              <p className="rounded-xl border border-brand/25 bg-brand/10 p-3 text-xs text-brand">
                {current.trailerNote}
              </p>
            )}
            <div className="pt-2">
              <Link
                href={`/movies/${current.id}`}
                onClick={() => setPreviewOpen(false)}
                className="btn-primary btn-sm"
              >
                Book seats for {current.title}
              </Link>
            </div>
          </div>
        </div>
      </DialogModal>
    </div>
  );
}
