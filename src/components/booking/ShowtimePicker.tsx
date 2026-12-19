"use client";

import { useState } from "react";
import Link from "next/link";
import { Cinema, City, Showtime } from "@/types";
import { formatNaira } from "@/utils/formatNaira";
import { displayTicketPrice } from "@/lib/pricing";

export default function ShowtimePicker({
  showtimes,
  cinemas,
  cities,
}: {
  showtimes: Showtime[];
  cinemas: Cinema[];
  cities: City[];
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
  const [city, setCity] = useState(cities[0]?.slug ?? "all");
  const [format, setFormat] = useState("all");

  const activeDate = uniqueDates.includes(selectedDate) ? selectedDate : uniqueDates[0] ?? "";
  const cityCinemas =
    city === "all" ? cinemas : cinemas.filter((c) => c.citySlug === city);

  const formats = Array.from(new Set(showtimes.map((s) => s.format)));

  const matchingCinemas = cityCinemas
    .map((cinema) => ({
      cinema,
      times: showtimes.filter(
        (s) =>
          s.cinemaId === cinema.id &&
          (!activeDate || s.showDate === activeDate) &&
          (format === "all" || s.format === format)
      ),
    }))
    .filter((x) => x.times.length > 0);

  return (
    <section className="mx-auto max-w-6xl px-4 py-12">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight">Showtimes</h2>
          <p className="mt-1 text-sm text-white/60">
            Select a showtime to pick your exact seat on the live hall map.
          </p>
        </div>
      </div>

      <div className="glass mt-5 flex flex-col gap-3 rounded-2xl p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2 overflow-x-auto" role="tablist" aria-label="Show dates">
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
                  {idx < 2 && (
                    <div className="text-[11px] opacity-75">{dateLabels.get(d)}</div>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-2">
          {formats.length > 1 && (
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value)}
              aria-label="Filter by format"
              className="field sm:w-32"
            >
              <option value="all">All formats</option>
              {formats.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          )}
          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            aria-label="Filter by city"
            className="field sm:w-44"
          >
            <option value="all">All cities</option>
            {cities.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-6 space-y-4">
        {matchingCinemas.map(({ cinema, times }) => (
          <div key={cinema.id} className="glass rounded-2xl p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <Link
                  href={`/cinemas/${cinema.id}`}
                  className="font-display text-xl font-bold hover:text-brand"
                >
                  {cinema.name}
                </Link>
                <p className="text-sm text-white/60">
                  {cinema.address} • {cinema.city}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {cinema.amenities.map((a) => (
                  <span
                    key={a}
                    className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-xs text-white/65"
                  >
                    {a}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-3">
              {times.map((s) => {
                const left = s.seatsLeft ?? 0;
                const soldOut = left <= 0;
                const low = left > 0 && left <= 18;
                return soldOut ? (
                  <span
                    key={s.id}
                    className="cursor-not-allowed rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-center opacity-50"
                  >
                    <div className="text-lg font-bold">{s.time}</div>
                    <div className="text-xs text-white/60">Sold out</div>
                  </span>
                ) : (
                  <Link
                    key={s.id}
                    href={`/booking/${s.id}`}
                    className="glass glass-hover rounded-xl px-4 py-2.5 text-center"
                  >
                    <div className="text-lg font-bold">{s.time}</div>
                    <div className="text-xs text-white/65">
                      {s.format} • {s.hall}
                    </div>
                    <div className="mt-0.5 text-xs font-semibold text-gold">
                      {formatNaira(displayTicketPrice(s.price))}
                    </div>
                    <div
                      className={`mt-1 text-[11px] font-medium ${
                        low ? "text-danger" : "text-brand/85"
                      }`}
                    >
                      {left} seats left
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}

        {matchingCinemas.length === 0 && (
          <div className="glass rounded-2xl p-8 text-center text-white/65">
            No showtimes match this date and city. Try selecting &ldquo;All cities&rdquo; or another day.
          </div>
        )}
      </div>
    </section>
  );
}
