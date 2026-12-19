"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { portalFetch } from "@/lib/portalClient";
import { formatNaira } from "@/utils/formatNaira";
import { displayTicketPrice, FEE_PER_TICKET } from "@/lib/pricing";

type MovieItem = {
  id: string;
  title: string;
  genres: string[];
  duration: number;
  rating: string;
  status: string;
};

type ShowRow = {
  id: string;
  movieId: string;
  movie: string;
  showDate: string;
  dateLabel: string;
  time: string;
  hall: string;
  format: string;
  price: number;
  active: boolean;
  sold: number;
  capacity: number;
};

type CinemaItem = { id: string; name: string; basePrice: number };

function todayIso() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
}

export default function PortalSchedulePage() {
  const [cinemas, setCinemas] = useState<CinemaItem[]>([]);
  const [cinemaId, setCinemaId] = useState("");
  const [movies, setMovies] = useState<MovieItem[]>([]);
  const [shows, setShows] = useState<ShowRow[]>([]);
  const [dayFilter, setDayFilter] = useState<"today" | "tomorrow" | "all">("all");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Showtime form state
  const [showMovieForm, setShowMovieForm] = useState(false);
  const [stForm, setStForm] = useState({
    movieId: "",
    showDate: todayIso(),
    time: "18:30",
    hall: "Hall 1",
    format: "2D",
    price: "4000",
  });
  const [stBusy, setStBusy] = useState(false);

  // Movie upload form state
  const [mvForm, setMvForm] = useState({
    title: "",
    genres: "Action, Drama",
    duration: "120",
    rating: "15",
    language: "English",
    status: "now-showing",
    posterUrl: "",
    director: "",
    cast: "",
    tagline: "",
    synopsis: "",
  });
  const [mvBusy, setMvBusy] = useState(false);

  const load = useCallback(
    async (cid?: string, day: "today" | "tomorrow" | "all" = dayFilter) => {
      setError("");
      try {
        const params = new URLSearchParams({ day });
        if (cid) params.set("cinema", cid);
        const res = await portalFetch(`/api/portal/overview?${params.toString()}`);
        const d = await res.json();
        if (!res.ok) throw new Error(d.error ?? "Could not load schedule.");
        setCinemas(d.cinemas ?? []);
        const activeCinema = d.cinema?.id ?? "";
        setCinemaId(activeCinema);
        const mList = (d.movies ?? []) as MovieItem[];
        setMovies(mList);
        setShows((d.shows ?? []) as ShowRow[]);
        setStForm((cur) => ({
          ...cur,
          movieId: cur.movieId && mList.some((m) => m.id === cur.movieId) ? cur.movieId : mList[0]?.id ?? "",
        }));
      } catch (e) {
        if (e instanceof Error && e.message !== "unauthorized") setError(e.message);
      } finally {
        setLoading(false);
      }
    },
    [dayFilter]
  );

  useEffect(() => {
    const t = setTimeout(() => {
      void load(cinemaId || undefined, dayFilter);
    }, 0);
    return () => clearTimeout(t);
  }, [dayFilter, cinemaId, load]);

  async function uploadMovie(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    setMvBusy(true);
    try {
      const res = await portalFetch("/api/portal/movies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: mvForm.title,
          genres: mvForm.genres,
          duration: Number(mvForm.duration),
          rating: mvForm.rating,
          language: mvForm.language,
          status: mvForm.status,
          posterUrl: mvForm.posterUrl || undefined,
          director: mvForm.director || undefined,
          cast: mvForm.cast || undefined,
          tagline: mvForm.tagline || undefined,
          synopsis: mvForm.synopsis,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "Could not upload movie.");
      setMessage(`Movie "${d.movie.title}" added! You can now schedule its dates and times below.`);
      setMvForm({
        title: "",
        genres: "Action, Drama",
        duration: "120",
        rating: "15",
        language: "English",
        status: "now-showing",
        posterUrl: "",
        director: "",
        cast: "",
        tagline: "",
        synopsis: "",
      });
      setShowMovieForm(false);
      await load(cinemaId, dayFilter);
      setStForm((cur) => ({ ...cur, movieId: d.movie.id }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload movie.");
    } finally {
      setMvBusy(false);
    }
  }

  async function addShowtime(e: React.FormEvent) {
    e.preventDefault();
    if (!cinemaId || !stForm.movieId) return;
    setError("");
    setMessage("");
    setStBusy(true);
    try {
      const res = await portalFetch("/api/portal/showtimes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cinemaId,
          movieId: stForm.movieId,
          showDate: stForm.showDate,
          time: stForm.time,
          hall: stForm.hall,
          format: stForm.format,
          price: Number(stForm.price),
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "Could not publish showtime.");
      setMessage(`Showtime published for ${stForm.showDate} at ${stForm.time}.`);
      await load(cinemaId, dayFilter);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not publish showtime.");
    } finally {
      setStBusy(false);
    }
  }

  async function toggleShow(s: ShowRow) {
    setError("");
    const res = await portalFetch(`/api/portal/showtimes/${encodeURIComponent(s.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !s.active }),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error ?? "Could not update showtime.");
      return;
    }
    await load(cinemaId, dayFilter);
  }

  async function deleteShow(s: ShowRow) {
    setError("");
    const res = await portalFetch(`/api/portal/showtimes/${encodeURIComponent(s.id)}`, {
      method: "DELETE",
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error ?? "Could not remove showtime.");
      return;
    }
    setMessage("Showtime removed.");
    await load(cinemaId, dayFilter);
  }

  const baseNum = Number(stForm.price) || 0;

  if (loading) return <p className="text-white/60">Loading schedule...</p>;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Movies &amp; Showtimes</h1>
          <p className="text-sm text-white/60">
            Upload new movie details and publish dates, times, halls, and ticket prices.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {cinemas.length > 1 && (
            <select
              className="field w-auto"
              value={cinemaId}
              onChange={(e) => setCinemaId(e.target.value)}
            >
              {cinemas.map((c) => (
                <option key={c.id} value={c.id} className="bg-ink text-white">
                  {c.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => setShowMovieForm((v) => !v)}
            className="btn-ghost btn-sm"
          >
            {showMovieForm ? "Hide movie upload" : "+ Upload new movie"}
          </button>
        </div>
      </div>

      {error && (
        <p className="rounded-xl border border-gold/40 bg-gold/10 p-3 text-sm text-gold">{error}</p>
      )}
      {message && (
        <p className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-3 text-sm text-emerald-300">
          {message}
        </p>
      )}

      {showMovieForm && (
        <form onSubmit={uploadMovie} className="glass-strong space-y-4 rounded-3xl p-6">
          <h2 className="font-display text-xl font-bold">Upload new movie details</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              required
              className="field"
              placeholder="Movie title"
              value={mvForm.title}
              onChange={(e) => setMvForm({ ...mvForm, title: e.target.value })}
            />
            <input
              required
              className="field"
              placeholder="Genres (e.g. Action, Drama)"
              value={mvForm.genres}
              onChange={(e) => setMvForm({ ...mvForm, genres: e.target.value })}
            />
            <input
              required
              type="number"
              min={30}
              max={400}
              className="field"
              placeholder="Duration (minutes)"
              value={mvForm.duration}
              onChange={(e) => setMvForm({ ...mvForm, duration: e.target.value })}
            />
            <select
              className="field"
              value={mvForm.rating}
              onChange={(e) => setMvForm({ ...mvForm, rating: e.target.value })}
            >
              {["G", "PG", "12A", "15", "18"].map((r) => (
                <option key={r} value={r} className="bg-ink text-white">
                  Rated {r}
                </option>
              ))}
            </select>
            <input
              required
              className="field"
              placeholder="Language (e.g. English, Yoruba)"
              value={mvForm.language}
              onChange={(e) => setMvForm({ ...mvForm, language: e.target.value })}
            />
            <select
              className="field"
              value={mvForm.status}
              onChange={(e) => setMvForm({ ...mvForm, status: e.target.value })}
            >
              <option value="now-showing" className="bg-ink text-white">Now showing</option>
              <option value="coming-soon" className="bg-ink text-white">Coming soon</option>
            </select>
            <input
              type="url"
              className="field"
              placeholder="Poster image URL (https://...)"
              value={mvForm.posterUrl}
              onChange={(e) => setMvForm({ ...mvForm, posterUrl: e.target.value })}
            />
            <input
              className="field"
              placeholder="Director (optional)"
              value={mvForm.director}
              onChange={(e) => setMvForm({ ...mvForm, director: e.target.value })}
            />
            <input
              className="field sm:col-span-2"
              placeholder="Cast (comma-separated, optional)"
              value={mvForm.cast}
              onChange={(e) => setMvForm({ ...mvForm, cast: e.target.value })}
            />
            <input
              className="field sm:col-span-2"
              placeholder="Short tagline (optional)"
              value={mvForm.tagline}
              onChange={(e) => setMvForm({ ...mvForm, tagline: e.target.value })}
            />
            <textarea
              required
              rows={3}
              className="field sm:col-span-2"
              placeholder="Movie synopsis (at least 10 characters)"
              value={mvForm.synopsis}
              onChange={(e) => setMvForm({ ...mvForm, synopsis: e.target.value })}
            />
          </div>
          <button type="submit" disabled={mvBusy} className="btn-primary">
            {mvBusy ? "Uploading movie..." : "Save movie"}
          </button>
        </form>
      )}

      <form onSubmit={addShowtime} className="glass space-y-4 rounded-3xl p-6">
        <h2 className="font-display text-xl font-bold">Publish showtime (date, time &amp; price)</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs text-white/55">Movie</label>
            <select
              className="field"
              value={stForm.movieId}
              onChange={(e) => setStForm({ ...stForm, movieId: e.target.value })}
            >
              {movies.map((m) => (
                <option key={m.id} value={m.id} className="bg-ink text-white">
                  {m.title} ({m.duration}m · {m.rating})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-white/55">Format</label>
            <select
              className="field"
              value={stForm.format}
              onChange={(e) => setStForm({ ...stForm, format: e.target.value })}
            >
              <option value="2D" className="bg-ink text-white">2D</option>
              <option value="3D" className="bg-ink text-white">3D</option>
              <option value="IMAX" className="bg-ink text-white">IMAX</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-white/55">Show date</label>
            <input
              required
              type="date"
              className="field"
              value={stForm.showDate}
              onChange={(e) => setStForm({ ...stForm, showDate: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-white/55">Showtime</label>
            <input
              required
              type="time"
              className="field"
              value={stForm.time}
              onChange={(e) => setStForm({ ...stForm, time: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-white/55">Hall / Screen</label>
            <input
              required
              className="field"
              placeholder="Hall 1"
              value={stForm.hall}
              onChange={(e) => setStForm({ ...stForm, hall: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs text-white/55">
              Your ticket price (₦) — SeatNaija adds {formatNaira(FEE_PER_TICKET)} online
            </label>
            <input
              required
              type="number"
              min={500}
              max={100000}
              step={100}
              className="field"
              value={stForm.price}
              onChange={(e) => setStForm({ ...stForm, price: e.target.value })}
            />
          </div>
          <div className="flex flex-col justify-end rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm">
            <span className="text-xs text-white/55">Guest sees online</span>
            <span className="font-display text-lg font-bold text-gold">
              {baseNum > 0 ? formatNaira(displayTicketPrice(baseNum)) : "—"}
            </span>
          </div>
        </div>
        <button type="submit" disabled={stBusy || !stForm.movieId} className="btn-primary">
          {stBusy ? "Publishing..." : "Publish showtime"}
        </button>
      </form>

      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-bold">Scheduled showtimes</h2>
          <div className="flex gap-2">
            {(["today", "tomorrow", "all"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setDayFilter(f)}
                className={`chip ${dayFilter === f ? "chip-active" : ""}`}
              >
                {f === "today" ? "Today" : f === "tomorrow" ? "Tomorrow" : "All upcoming"}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          {shows.length === 0 && (
            <p className="glass rounded-2xl p-6 text-center text-sm text-white/60">
              No showtimes found for this filter.
            </p>
          )}
          {shows.map((s) => (
            <div
              key={s.id}
              className="glass flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4"
            >
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-display text-lg font-bold">{s.movie}</p>
                  {!s.active && (
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs text-white/60">
                      Paused
                    </span>
                  )}
                </div>
                <p className="text-sm text-white/60">
                  {s.dateLabel} ({s.showDate}) · {s.time} · {s.hall} · {s.format}
                </p>
                <p className="mt-1 text-xs text-white/50">
                  Cinema price: {formatNaira(s.price)} · Online price:{" "}
                  <span className="text-gold">{formatNaira(displayTicketPrice(s.price))}</span> ·{" "}
                  <span className="text-brand">{s.sold}</span>/{s.capacity} sold
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/portal/guests/${s.id}`} className="btn-ghost btn-sm">
                  Guests
                </Link>
                <button type="button" onClick={() => void toggleShow(s)} className="btn-ghost btn-sm">
                  {s.active ? "Pause" : "Activate"}
                </button>
                {s.sold === 0 && (
                  <button
                    type="button"
                    onClick={() => void deleteShow(s)}
                    className="btn-ghost btn-sm text-gold"
                  >
                    Delete
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
