"use client";

import { useState } from "react";
import { City, Movie } from "@/types";
import MovieCard from "./MovieCard";

const tabs = [
  { key: "all", label: "All movies" },
  { key: "now-showing", label: "Now showing" },
  { key: "coming-soon", label: "Coming soon" },
] as const;

export default function MovieBrowser({
  movies,
  cities,
  minPrices,
  initialQuery = "",
  initialStatus = "all",
  movieIdsByCity,
}: {
  movies: Movie[];
  cities: City[];
  minPrices: Record<string, number>;
  initialQuery?: string;
  initialStatus?: string;
  movieIdsByCity: Record<string, string[]>;
}) {
  const validTab =
    initialStatus === "now-showing" || initialStatus === "coming-soon"
      ? initialStatus
      : "all";
  const [q, setQ] = useState(initialQuery);
  const [tab, setTab] = useState<(typeof tabs)[number]["key"]>(validTab);
  const [city, setCity] = useState("all");
  const [genre, setGenre] = useState("all");

  const genres = Array.from(new Set(movies.flatMap((m) => m.genres))).sort();
  const cityMovieSet = city === "all" ? null : new Set(movieIdsByCity[city] ?? []);

  const filtered = movies.filter((m) => {
    if (tab !== "all" && m.status !== tab) return false;
    if (cityMovieSet && !cityMovieSet.has(m.id)) return false;
    if (genre !== "all" && !m.genres.includes(genre)) return false;
    if (q.trim()) {
      const term = q.trim().toLowerCase();
      const hay = [m.title, ...m.genres, ...(m.cast ?? []), m.director ?? ""].join(" ").toLowerCase();
      if (!hay.includes(term)) return false;
    }
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-extrabold tracking-tight">Movies</h1>
          <p className="mt-1 text-sm text-white/60">
            Browse what is playing across Nigeria or filter by city and genre.
          </p>
        </div>
        <p className="text-sm text-white/55" aria-live="polite">
          Showing {filtered.length} of {movies.length} titles
        </p>
      </div>

      <div className="glass mt-6 space-y-4 rounded-2xl p-4">
        <div
          role="tablist"
          aria-label="Filter movies by release status"
          className="flex overflow-x-auto border-b border-white/10"
        >
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className="tab-btn"
            >
              {t.label}
            </button>
          ))}
        </div>

        <search>
          <div className="grid gap-3 sm:grid-cols-[1fr_11rem_11rem]">
            <div>
              <label htmlFor="movies-filter-q" className="visually-hidden">
                Search movies by title, genre, or cast
              </label>
              <input
                id="movies-filter-q"
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search by title, genre, director, or cast..."
                className="field"
              />
            </div>
            <div>
              <label htmlFor="movies-filter-city" className="visually-hidden">
                Filter by city
              </label>
              <select
                id="movies-filter-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="field"
              >
                <option value="all">All cities</option>
                {cities.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="movies-filter-genre" className="visually-hidden">
                Filter by genre
              </label>
              <select
                id="movies-filter-genre"
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className="field"
              >
                <option value="all">All genres</option>
                {genres.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </search>
      </div>

      {filtered.length === 0 ? (
        <div className="glass mt-8 rounded-2xl p-10 text-center">
          <p className="text-white/75">
            No movies match your filters. Try clearing your search or picking another city.
          </p>
          <button
            type="button"
            onClick={() => {
              setQ("");
              setTab("all");
              setCity("all");
              setGenre("all");
            }}
            className="btn-secondary btn-sm mt-4"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
          {filtered.map((m) => (
            <MovieCard key={m.id} movie={m} minPrice={minPrices[m.id] ?? null} />
          ))}
        </div>
      )}
    </div>
  );
}
