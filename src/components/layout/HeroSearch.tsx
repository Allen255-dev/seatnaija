"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { City } from "@/types";

export default function HeroSearch({ cities }: { cities: City[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const term = q.trim();
    router.push(term ? `/movies?q=${encodeURIComponent(term)}` : "/movies");
  }

  return (
    <div className="mt-8 max-w-xl">
      <search>
        <form
          onSubmit={submit}
          className="glass-strong flex items-center gap-2 rounded-full p-1.5 pl-5"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0 text-white/60"
          >
            <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
            <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <label htmlFor="hero-movie-search" className="visually-hidden">
            Search movies by title, genre, or cast
          </label>
          <input
            id="hero-movie-search"
            type="search"
            name="q"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search movie, genre, or actor..."
            className="min-w-0 flex-1 bg-transparent py-2 text-base text-white outline-none placeholder:text-white/40 sm:text-sm"
          />
          <button type="submit" className="btn-primary btn-sm btn-pill">
            Search
          </button>
        </form>
      </search>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-sm text-white/55">Browse by city:</span>
        {cities.map((c) => (
          <Link key={c.slug} href={`/city/${c.slug}`} className="chip">
            {c.name}
          </Link>
        ))}
      </div>
    </div>
  );
}
