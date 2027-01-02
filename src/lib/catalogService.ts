import { getDb, type Row } from "./db";
import { HALL_CAPACITY } from "./seats";
import { dayOffsetFromIso, formatIsoDate, lagosIsoDate } from "@/utils/dates";
import type { Cinema, City, Movie, MovieStatus, Showtime, ShowtimeFormat } from "@/types";

function parseJsonArray(raw: unknown): string[] {
  try {
    const v = JSON.parse(String(raw ?? "[]"));
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}

export function slugifyId(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

function rowToMovie(r: Row): Movie {
  return {
    id: String(r.id),
    title: String(r.title),
    genres: parseJsonArray(r.genres),
    duration: Number(r.duration),
    rating: String(r.rating),
    language: String(r.language),
    synopsis: String(r.synopsis),
    status: (r.status === "coming-soon" ? "coming-soon" : "now-showing") as MovieStatus,
    gradient: String(r.gradient || "from-brand to-ink"),
    posterUrl: r.poster_url ? String(r.poster_url) : null,
    director: r.director ? String(r.director) : null,
    cast: parseJsonArray(r.cast_list),
    tagline: r.tagline ? String(r.tagline) : null,
    trailerNote: r.trailer_note ? String(r.trailer_note) : null,
    featured: Number(r.featured ?? 0) === 1,
    uploadedByCinemaId: r.cinema_id ? String(r.cinema_id) : null,
  };
}

function attachCinemaLabels(db: ReturnType<typeof getDb>, movies: Movie[]): Movie[] {
  if (movies.length === 0) return movies;
  const cinemaRows = db.prepare("SELECT id, name FROM cinemas").all();
  const cinemaById = new Map<string, string>();
  for (const r of cinemaRows) cinemaById.set(String(r.id), String(r.name));

  const today = lagosIsoDate(0);
  const showingRows = db
    .prepare(
      `SELECT DISTINCT s.movie_id, c.name
       FROM showtimes s
       JOIN cinemas c ON c.id = s.cinema_id
       WHERE s.active = 1 AND c.active = 1 AND s.show_date >= ?
       ORDER BY c.name ASC`
    )
    .all(today);

  const showingMap = new Map<string, string[]>();
  for (const r of showingRows) {
    const mid = String(r.movie_id);
    const list = showingMap.get(mid) ?? [];
    list.push(String(r.name));
    showingMap.set(mid, list);
  }

  return movies.map((m) => {
    const uploadedByCinemaName = m.uploadedByCinemaId
      ? cinemaById.get(m.uploadedByCinemaId) ?? null
      : null;
    const showingNames = showingMap.get(m.id) ?? [];
    const cinemaNames = uploadedByCinemaName
      ? [uploadedByCinemaName, ...showingNames.filter((n) => n !== uploadedByCinemaName)]
      : showingNames;
    return {
      ...m,
      uploadedByCinemaName,
      cinemaNames,
    };
  });
}

function rowToCinema(r: Row): Cinema {
  return {
    id: String(r.id),
    name: String(r.name),
    city: String(r.city),
    citySlug: String(r.city_slug),
    area: String(r.area),
    address: String(r.address),
    amenities: parseJsonArray(r.amenities),
    basePrice: Number(r.base_price),
    gradient: String(r.gradient || "from-brand to-ink"),
    hallsCount: Number(r.halls_count ?? 3),
    active: Number(r.active ?? 1) === 1,
  };
}

function rowToShowtime(r: Row, takenCount = 0): Showtime {
  const showDate = String(r.show_date || lagosIsoDate(Number(r.day ?? 0)));
  const day = dayOffsetFromIso(showDate);
  return {
    id: String(r.id),
    movieId: String(r.movie_id),
    cinemaId: String(r.cinema_id),
    day,
    showDate,
    dateLabel: formatIsoDate(showDate),
    time: String(r.time),
    hall: String(r.hall),
    format: (r.format === "3D" || r.format === "IMAX" ? r.format : "2D") as ShowtimeFormat,
    price: Number(r.price),
    active: Number(r.active ?? 1) === 1,
    capacity: HALL_CAPACITY,
    seatsLeft: Math.max(0, HALL_CAPACITY - takenCount),
  };
}

export function listCities(): City[] {
  const rows = getDb()
    .prepare("SELECT slug, name FROM cities ORDER BY sort_order ASC, name ASC")
    .all();
  return rows.map((r) => ({ slug: String(r.slug), name: String(r.name) }));
}

export function getCity(slug: string): City | undefined {
  const row = getDb().prepare("SELECT slug, name FROM cities WHERE slug = ?").get(slug);
  return row ? { slug: String(row.slug), name: String(row.name) } : undefined;
}

export function listMovies(filters?: {
  status?: string | null;
  q?: string | null;
  genre?: string | null;
  city?: string | null;
}): Movie[] {
  const db = getDb();
  let rows = attachCinemaLabels(
    db,
    db
      .prepare("SELECT * FROM movies ORDER BY featured DESC, created_at ASC, title ASC")
      .all()
      .map(rowToMovie)
  );

  if (filters?.status && filters.status !== "all") {
    rows = rows.filter((m) => m.status === filters.status);
  }
  if (filters?.genre && filters.genre !== "all") {
    const g = filters.genre.toLowerCase();
    rows = rows.filter((m) => m.genres.some((x) => x.toLowerCase() === g));
  }
  if (filters?.q) {
    const q = filters.q.trim().toLowerCase();
    rows = rows.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.genres.some((g) => g.toLowerCase().includes(q)) ||
        (m.cast ?? []).some((c) => c.toLowerCase().includes(q)) ||
        (m.director ?? "").toLowerCase().includes(q)
    );
  }
  if (filters?.city && filters.city !== "all") {
    const today = lagosIsoDate(0);
    const playingRows = db
      .prepare(
        `SELECT DISTINCT s.movie_id
         FROM showtimes s
         JOIN cinemas c ON c.id = s.cinema_id
         WHERE s.active = 1 AND c.active = 1 AND c.city_slug = ? AND s.show_date >= ?`
      )
      .all(filters.city, today);
    const ids = new Set(playingRows.map((r) => String(r.movie_id)));
    rows = rows.filter((m) => ids.has(m.id));
  }
  return rows;
}

export function getMovie(id: string): Movie | undefined {
  const db = getDb();
  const row = db.prepare("SELECT * FROM movies WHERE id = ?").get(id);
  return row ? attachCinemaLabels(db, [rowToMovie(row)])[0] : undefined;
}

export function listCinemas(filters?: { city?: string | null; includeInactive?: boolean }): Cinema[] {
  const db = getDb();
  const rows = db
    .prepare(
      filters?.includeInactive
        ? "SELECT * FROM cinemas ORDER BY city ASC, name ASC"
        : "SELECT * FROM cinemas WHERE active = 1 ORDER BY city ASC, name ASC"
    )
    .all()
    .map(rowToCinema);

  if (filters?.city && filters.city !== "all") {
    return rows.filter((c) => c.citySlug === filters.city);
  }
  return rows;
}

export function getCinema(id: string): Cinema | undefined {
  const row = getDb().prepare("SELECT * FROM cinemas WHERE id = ?").get(id);
  return row ? rowToCinema(row) : undefined;
}

function getTakenCountsByShowtime(): Map<string, number> {
  const db = getDb();
  const now = Date.now();
  db.prepare("DELETE FROM holds WHERE expires_at <= ?").run(now);

  const counts = new Map<string, number>();
  const booked = db
    .prepare("SELECT showtime_id, COUNT(*) AS n FROM booked_seats GROUP BY showtime_id")
    .all();
  for (const r of booked) {
    counts.set(String(r.showtime_id), Number(r.n));
  }
  const blocked = db
    .prepare("SELECT showtime_id, COUNT(*) AS n FROM blocked_seats GROUP BY showtime_id")
    .all();
  for (const r of blocked) {
    const id = String(r.showtime_id);
    counts.set(id, (counts.get(id) ?? 0) + Number(r.n));
  }
  const holds = db
    .prepare("SELECT showtime_id, COUNT(*) AS n FROM holds WHERE expires_at > ? GROUP BY showtime_id")
    .all(now);
  for (const r of holds) {
    const id = String(r.showtime_id);
    counts.set(id, (counts.get(id) ?? 0) + Number(r.n));
  }
  return counts;
}

export function listShowtimes(filters?: {
  movieId?: string | null;
  cinemaId?: string | null;
  city?: string | null;
  showDate?: string | null;
  day?: number | null;
  includePast?: boolean;
  includeInactive?: boolean;
}): Showtime[] {
  const db = getDb();
  const clauses: string[] = [];
  const params: unknown[] = [];

  if (!filters?.includeInactive) {
    clauses.push("s.active = 1");
  }
  if (!filters?.includePast) {
    clauses.push("s.show_date >= ?");
    params.push(lagosIsoDate(0));
  }
  if (filters?.movieId) {
    clauses.push("s.movie_id = ?");
    params.push(filters.movieId);
  }
  if (filters?.cinemaId) {
    clauses.push("s.cinema_id = ?");
    params.push(filters.cinemaId);
  }
  if (filters?.city && filters.city !== "all") {
    clauses.push("c.city_slug = ?");
    params.push(filters.city);
  }
  if (filters?.showDate) {
    clauses.push("s.show_date = ?");
    params.push(filters.showDate);
  } else if (typeof filters?.day === "number" && !Number.isNaN(filters.day)) {
    clauses.push("s.show_date = ?");
    params.push(lagosIsoDate(filters.day));
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const rows = db
    .prepare(
      `SELECT s.*
       FROM showtimes s
       JOIN cinemas c ON c.id = s.cinema_id
       ${where}
       ORDER BY s.show_date ASC, s.time ASC`
    )
    .all(...params);

  const counts = getTakenCountsByShowtime();
  return rows.map((r) => rowToShowtime(r, counts.get(String(r.id)) ?? 0));
}

export function getShowtime(id: string): Showtime | undefined {
  const row = getDb().prepare("SELECT * FROM showtimes WHERE id = ?").get(id);
  if (!row) return undefined;
  const counts = getTakenCountsByShowtime();
  return rowToShowtime(row, counts.get(id) ?? 0);
}

export function getLowestPriceByMovie(): Record<string, number> {
  const today = lagosIsoDate(0);
  const rows = getDb()
    .prepare(
      "SELECT movie_id, MIN(price) AS min_price FROM showtimes WHERE active = 1 AND show_date >= ? GROUP BY movie_id"
    )
    .all(today);
  const out: Record<string, number> = {};
  for (const r of rows) {
    out[String(r.movie_id)] = Number(r.min_price);
  }
  return out;
}

export function getCinemaStatsMap(): Record<string, { todayShows: number; moviesCount: number }> {
  const today = lagosIsoDate(0);
  const rows = getDb()
    .prepare(
      `SELECT cinema_id,
              SUM(CASE WHEN show_date = ? THEN 1 ELSE 0 END) AS today_shows,
              COUNT(DISTINCT movie_id) AS movies_count
       FROM showtimes
       WHERE active = 1 AND show_date >= ?
       GROUP BY cinema_id`
    )
    .all(today, today);
  const out: Record<string, { todayShows: number; moviesCount: number }> = {};
  for (const r of rows) {
    out[String(r.cinema_id)] = {
      todayShows: Number(r.today_shows ?? 0),
      moviesCount: Number(r.movies_count ?? 0),
    };
  }
  return out;
}

export function subscribeMovieAlert(input: {
  movieId: string;
  email: unknown;
  phone?: unknown;
  citySlug?: unknown;
}) {
  const movie = getMovie(input.movieId);
  if (!movie) return { ok: false as const, status: 404, error: "Movie not found." };
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase().slice(0, 120) : "";
  const phone = typeof input.phone === "string" ? input.phone.trim().slice(0, 30) : "";
  const citySlug = typeof input.citySlug === "string" ? input.citySlug.trim().slice(0, 40) : "";

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false as const, status: 400, error: "Enter a valid email address." };
  }

  getDb()
    .prepare(
      `INSERT INTO movie_alerts (movie_id, email, phone, city_slug, created_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(movie_id, email) DO UPDATE SET phone = excluded.phone, city_slug = excluded.city_slug`
    )
    .run(input.movieId, email, phone || null, citySlug || null, Date.now());

  return { ok: true as const };
}
