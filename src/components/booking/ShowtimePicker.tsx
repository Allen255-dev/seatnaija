"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Cinema, Showtime } from "@/types";
import { cities } from "@/data/cinemas";
import { formatShowDate } from "@/utils/dates";
import { formatNaira } from "@/utils/formatNaira";

export default function ShowtimePicker({
  showtimes,
  cinemas,
}: {
  showtimes: Showtime[];
  cinemas: Cinema[];
}) {
  const [day, setDay] = useState(0);
  const [city, setCity] = useState(cities[0].slug);
  const [dates, setDates] = useState(["", "", ""]);

  useEffect(() => {
    setDates([0, 1, 2].map(formatShowDate));
  }, []);

  const dayNames = ["Today", "Tomorrow", "Day 3"];
  const cityCinemas = cinemas.filter((c) => c.citySlug === city);
  const hasAny = cityCinemas.some((c) =>
    showtimes.some((s) => s.cinemaId === c.id && s.day === day)
  );

  return (
    <section className="mx-auto max-w-6xl px-4 py-12">
      <h2 className="text-3xl font-extrabold tracking-tight">Showtimes</h2>

      <div className="glass mt-5 flex flex-col gap-3 rounded-2xl p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2">
          {[0, 1, 2].map((d) => (
            <button
              key={d}
              onClick={() => setDay(d)}
              className={`chip !rounded-xl text-left ${day === d ? "chip-active" : ""}`}
            >
              <div>{dayNames[d]}</div>
              <div className="text-xs opacity-70">{dates[d]}</div>
            </button>
          ))}
        </div>
        <select
          value={city}
          onChange={(e) => setCity(e.target.value)}
          aria-label="City"
          className="field sm:w-48"
        >
          {cities.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-6 space-y-4">
        {cityCinemas.map((cinema) => {
          const times = showtimes.filter((s) => s.cinemaId === cinema.id && s.day === day);
          if (times.length === 0) return null;
          return (
            <div key={cinema.id} className="glass rounded-2xl p-5">
              <div className="font-bold">{cinema.name}</div>
              <div className="text-sm text-white/60">{cinema.address}</div>
              <div className="mt-4 flex flex-wrap gap-3">
                {times.map((s) => (
                  <Link
                    key={s.id}
                    href={`/booking/${s.id}`}
                    className="glass glass-hover rounded-xl px-4 py-2.5 text-center"
                  >
                    <div className="text-lg font-bold">{s.time}</div>
                    <div className="text-xs text-white/60">
                      {s.format}, {s.hall}
                    </div>
                    <div className="text-xs font-semibold text-gold">
                      {formatNaira(s.price)}
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          );
        })}
        {!hasAny && (
          <p className="text-white/60">
            No showtimes in this city on this day. Try another day or city.
          </p>
        )}
      </div>
    </section>
  );
}
