"use client";

import { useState } from "react";
import Link from "next/link";
import { Movie, Showtime } from "@/types";
import Poster from "@/components/movies/Poster";
import { formatNaira } from "@/utils/formatNaira";
import { displayTicketPrice } from "@/lib/pricing";

export default function CinemaSchedule({
  movies,
  showtimes,
}: {
  movies: Movie[];
  showtimes: Showtime[];
}) {
  const uniqueDates = Array.from(
    new Set(showtimes.map((s) => s.showDate).filter((d): d is string => Boolean(d)))
  ).sort();

  const dateLabels = new Map<string, string>();
  for (const s of showtimes) {
    if (s.showDate && s.dateLabel && !dateLabels.has(s.showDate)) {
      dateLabels.set(s.showDate, s.dateLabel);
    }
  }

  const [selectedDate, setSelectedDate] = useState(uniqueDates[0] ?? "");
  const activeDate = uniqueDates.includes(selectedDate) ? selectedDate : uniqueDates[0] ?? "";

  const moviesWithTimes = movies
    .map((movie) => ({
      movie,
      times: showtimes.filter(
        (s) => s.movieId === movie.id && (!activeDate || s.showDate === activeDate)
      ),
    }))
    .filter((x) => x.times.length > 0);

  return (
    <section className="mx-auto max-w-6xl px-4 pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 className="text-2xl font-bold sm:text-3xl">Schedule</h2>
        <div className="flex gap-2 overflow-x-auto" role="tablist" aria-label="Cinema schedule dates">
          {uniqueDates.map((d, idx) => {
            const label = idx === 0 ? "Today" : idx === 1 ? "Tomorrow" : dateLabels.get(d) ?? d;
            return (
              <button
                key={d}
                type="button"
                role="tab"
                aria-selected={activeDate === d}
                onClick={() => setSelectedDate(d)}
                className={`chip shrink-0 !rounded-xl text-left ${
                  activeDate === d ? "chip-active" : ""
                }`}
              >
                <div>
                  <div className="leading-tight">{label}</div>
                  {idx < 2 && <div className="text-[11px] opacity-75">{dateLabels.get(d)}</div>}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-6 space-y-4">
        {moviesWithTimes.map(({ movie, times }) => (
          <div key={movie.id} className="glass flex flex-col gap-4 rounded-2xl p-4 sm:flex-row">
            <Link href={`/movies/${movie.id}`} className="shrink-0">
              <Poster movie={movie} size="sm" className="w-20 !rounded-xl" />
            </Link>
            <div className="flex-1">
              <Link
                href={`/movies/${movie.id}`}
                className="font-display text-xl font-bold hover:text-brand"
              >
                {movie.title}
              </Link>
              <p className="text-sm text-white/60">
                {movie.genres.join(", ")} • {movie.duration} min • Rated {movie.rating}
              </p>
              <div className="mt-3 flex flex-wrap gap-2.5">
                {times.map((s) => {
                  const left = s.seatsLeft ?? 0;
                  const soldOut = left <= 0;
                  return soldOut ? (
                    <span
                      key={s.id}
                      className="cursor-not-allowed rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-center opacity-50"
                    >
                      <div className="font-bold">{s.time}</div>
                      <div className="text-[11px] text-white/60">Sold out</div>
                    </span>
                  ) : (
                    <Link
                      key={s.id}
                      href={`/booking/${s.id}`}
                      className="glass glass-hover rounded-xl px-3.5 py-2 text-center"
                    >
                      <div className="font-bold">{s.time}</div>
                      <div className="text-[11px] text-gold">
                        {s.format} • {formatNaira(displayTicketPrice(s.price))}
                      </div>
                      <div className="text-[10px] text-brand/85">{left} left</div>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        ))}

        {moviesWithTimes.length === 0 && (
          <div className="glass rounded-2xl p-8 text-center text-white/60">
            No showtimes scheduled for this date yet.
          </div>
        )}
      </div>
    </section>
  );
}
