"use client";

import { useEffect, useState } from "react";
import { Movie } from "@/types";
import MovieCard from "./MovieCard";

const tabs = [
  { key: "all", label: "All" },
  { key: "now-showing", label: "Now showing" },
  { key: "coming-soon", label: "Coming soon" },
] as const;

export default function MovieBrowser({ movies }: { movies: Movie[] }) {
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<(typeof tabs)[number]["key"]>("all");

  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get("q");
    if (p) setQ(p);
  }, []);

  const filtered = movies.filter(
    (m) =>
      (tab === "all" || m.status === tab) &&
      (m.title.toLowerCase().includes(q.toLowerCase()) ||
        m.genres.join(" ").toLowerCase().includes(q.toLowerCase()))
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="text-4xl font-extrabold">Movies</h1>

      <div className="glass mt-6 flex flex-col gap-3 rounded-2xl p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`chip ${tab === t.key ? "chip-active" : ""}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by title or genre"
          className="field sm:w-72"
        />
      </div>

      {filtered.length === 0 ? (
        <p className="mt-10 text-white/60">
          No movies match your search. Try a different title or genre.
        </p>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {filtered.map((m) => (
            <MovieCard key={m.id} movie={m} />
          ))}
        </div>
      )}
    </div>
  );
}
