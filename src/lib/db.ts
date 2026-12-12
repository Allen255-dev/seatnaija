import fs from "node:fs";
import path from "node:path";
import { cities as seedCities, cinemas as seedCinemas } from "@/data/cinemas";
import { movies as seedMovies } from "@/data/movies";
import { showtimes as seedShowtimes } from "@/data/showtimes";
import { getTakenSeats } from "./seats";
import { lagosIsoDate } from "@/utils/dates";

export type Row = Record<string, unknown>;

interface Stmt {
  run(...params: unknown[]): unknown;
  get(...params: unknown[]): Row | undefined;
  all(...params: unknown[]): Row[];
}

export interface DB {
  exec(sql: string): void;
  prepare(sql: string): Stmt;
}

const g = globalThis as unknown as { __seatnaijaDb?: DB };

const SCHEMA = `
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  PRAGMA busy_timeout = 5000;
  PRAGMA cache_size = -64000;
  PRAGMA temp_store = MEMORY;

  CREATE TABLE IF NOT EXISTS holds (
    showtime_id TEXT NOT NULL,
    seat TEXT NOT NULL,
    session_id TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    PRIMARY KEY (showtime_id, seat)
  );
  CREATE INDEX IF NOT EXISTS idx_holds_session ON holds (session_id, showtime_id);
  CREATE INDEX IF NOT EXISTS idx_holds_expires ON holds (expires_at);

  CREATE TABLE IF NOT EXISTS bookings (
    ref TEXT PRIMARY KEY,
    showtime_id TEXT NOT NULL,
    session_id TEXT NOT NULL,
    movie_title TEXT NOT NULL,
    cinema_name TEXT NOT NULL,
    city TEXT NOT NULL,
    hall TEXT NOT NULL,
    format TEXT NOT NULL,
    date_label TEXT NOT NULL,
    show_date TEXT,
    time TEXT NOT NULL,
    seats TEXT NOT NULL,
    subtotal INTEGER NOT NULL,
    fee INTEGER NOT NULL,
    discount INTEGER NOT NULL DEFAULT 0,
    promo_code TEXT,
    total INTEGER NOT NULL,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    payment_method TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at INTEGER NOT NULL,
    paid_at INTEGER,
    checked_in_at INTEGER
  );

  CREATE TABLE IF NOT EXISTS booked_seats (
    showtime_id TEXT NOT NULL,
    seat TEXT NOT NULL,
    booking_ref TEXT NOT NULL,
    PRIMARY KEY (showtime_id, seat)
  );

  CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    booking_ref TEXT NOT NULL,
    provider TEXT NOT NULL,
    provider_ref TEXT,
    amount INTEGER NOT NULL,
    status TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS staff (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL,
    cinema_id TEXT,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS staff_sessions (
    token_hash TEXT PRIMARY KEY,
    staff_id INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS cinema_leads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cinema TEXT,
    city TEXT,
    name TEXT,
    phone TEXT,
    email TEXT,
    status TEXT NOT NULL DEFAULT 'new',
    notes TEXT,
    created_at INTEGER,
    updated_at INTEGER
  );

  CREATE TABLE IF NOT EXISTS cities (
    slug TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS cinemas (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    city TEXT NOT NULL,
    city_slug TEXT NOT NULL,
    area TEXT NOT NULL,
    address TEXT NOT NULL,
    amenities TEXT NOT NULL,
    base_price INTEGER NOT NULL,
    gradient TEXT NOT NULL,
    halls_count INTEGER NOT NULL DEFAULT 3,
    active INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS movies (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    genres TEXT NOT NULL,
    duration INTEGER NOT NULL,
    rating TEXT NOT NULL,
    language TEXT NOT NULL,
    synopsis TEXT NOT NULL,
    status TEXT NOT NULL,
    gradient TEXT NOT NULL,
    poster_url TEXT,
    director TEXT,
    cast_list TEXT,
    tagline TEXT,
    trailer_note TEXT,
    featured INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS showtimes (
    id TEXT PRIMARY KEY,
    movie_id TEXT NOT NULL,
    cinema_id TEXT NOT NULL,
    day INTEGER NOT NULL DEFAULT 0,
    show_date TEXT NOT NULL,
    time TEXT NOT NULL,
    hall TEXT NOT NULL,
    format TEXT NOT NULL,
    price INTEGER NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    is_template INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_showtimes_movie ON showtimes (movie_id, show_date);
  CREATE INDEX IF NOT EXISTS idx_showtimes_cinema ON showtimes (cinema_id, show_date);

  CREATE TABLE IF NOT EXISTS blocked_seats (
    showtime_id TEXT NOT NULL,
    seat TEXT NOT NULL,
    reason TEXT NOT NULL DEFAULT 'box_office',
    PRIMARY KEY (showtime_id, seat)
  );

  CREATE TABLE IF NOT EXISTS promo_codes (
    code TEXT PRIMARY KEY,
    description TEXT NOT NULL,
    discount_type TEXT NOT NULL,
    discount_value INTEGER NOT NULL,
    min_subtotal INTEGER NOT NULL DEFAULT 0,
    max_discount INTEGER,
    active INTEGER NOT NULL DEFAULT 1,
    uses_count INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS movie_alerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    movie_id TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    city_slug TEXT,
    created_at INTEGER NOT NULL,
    UNIQUE(movie_id, email)
  );
`;

function ensureColumn(db: DB, table: string, col: string, ddl: string) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!cols.some((c) => c.name === col)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
  }
}

function seedCatalog(db: DB) {
  const now = Date.now();
  db.exec("BEGIN IMMEDIATE");
  try {
    const cityCount = Number(db.prepare("SELECT COUNT(*) AS n FROM cities").get()?.n ?? 0);
    if (cityCount === 0) {
      const ins = db.prepare("INSERT OR IGNORE INTO cities (slug, name, sort_order) VALUES (?, ?, ?)");
      seedCities.forEach((c, i) => ins.run(c.slug, c.name, i));
    }

    const cinemaCount = Number(db.prepare("SELECT COUNT(*) AS n FROM cinemas").get()?.n ?? 0);
    if (cinemaCount === 0) {
      const ins = db.prepare(
        `INSERT OR IGNORE INTO cinemas
         (id, name, city, city_slug, area, address, amenities, base_price, gradient, halls_count, active, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 3, 1, ?)`
      );
      for (const c of seedCinemas) {
        ins.run(
          c.id,
          c.name,
          c.city,
          c.citySlug,
          c.area,
          c.address,
          JSON.stringify(c.amenities),
          c.basePrice,
          c.gradient,
          now
        );
      }
    }

    const movieCount = Number(db.prepare("SELECT COUNT(*) AS n FROM movies").get()?.n ?? 0);
    if (movieCount === 0) {
      const ins = db.prepare(
        `INSERT OR IGNORE INTO movies
         (id, title, genres, duration, rating, language, synopsis, status, gradient, poster_url, director, cast_list, tagline, trailer_note, featured, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const m of seedMovies) {
        ins.run(
          m.id,
          m.title,
          JSON.stringify(m.genres),
          m.duration,
          m.rating,
          m.language,
          m.synopsis,
          m.status,
          m.gradient,
          m.posterUrl ?? null,
          m.director ?? null,
          JSON.stringify(m.cast ?? []),
          m.tagline ?? null,
          m.trailerNote ?? null,
          m.featured ? 1 : 0,
          now
        );
      }
    }

    const showCount = Number(db.prepare("SELECT COUNT(*) AS n FROM showtimes").get()?.n ?? 0);
    if (showCount === 0) {
      const insShow = db.prepare(
        `INSERT OR IGNORE INTO showtimes
         (id, movie_id, cinema_id, day, show_date, time, hall, format, price, active, is_template, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?)`
      );
      const insBlocked = db.prepare(
        "INSERT OR IGNORE INTO blocked_seats (showtime_id, seat, reason) VALUES (?, ?, 'box_office')"
      );
      const bookedRows = db.prepare("SELECT showtime_id, seat FROM booked_seats").all();
      const bookedSet = new Set(bookedRows.map((r) => `${String(r.showtime_id)}::${String(r.seat)}`));

      for (const s of seedShowtimes) {
        insShow.run(
          s.id,
          s.movieId,
          s.cinemaId,
          s.day,
          lagosIsoDate(s.day),
          s.time,
          s.hall,
          s.format,
          s.price,
          now
        );
        for (const seat of getTakenSeats(s.id)) {
          if (!bookedSet.has(`${s.id}::${seat}`)) {
            insBlocked.run(s.id, seat);
          }
        }
      }
    }

    const promoCount = Number(db.prepare("SELECT COUNT(*) AS n FROM promo_codes").get()?.n ?? 0);
    if (promoCount === 0) {
      const insPromo = db.prepare(
        `INSERT OR IGNORE INTO promo_codes
         (code, description, discount_type, discount_value, min_subtotal, max_discount, active, uses_count)
         VALUES (?, ?, ?, ?, ?, ?, 1, 0)`
      );
      insPromo.run("NAIJA10", "10% off your tickets (up to ₦2,500)", "percent", 10, 3000, 2500);
      insPromo.run("WEEKEND500", "₦500 off orders from ₦8,000", "fixed", 500, 8000, null);
      insPromo.run("FIRSTTIME", "₦1,000 off your first booking from ₦5,000", "fixed", 1000, 5000, null);
    }

    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

/** Keeps sample rolling showtimes aligned with Nigeria's current date. */
function rollSampleSchedule(db: DB) {
  const today = lagosIsoDate(0);
  const stale = db
    .prepare("SELECT 1 FROM showtimes WHERE is_template = 1 AND show_date < ? LIMIT 1")
    .get(today);
  if (!stale) return;
  for (const day of [0, 1, 2]) {
    db.prepare("UPDATE showtimes SET show_date = ? WHERE is_template = 1 AND day = ?").run(
      lagosIsoDate(day),
      day
    );
  }
}

function open(): DB {
  const p = process as unknown as { getBuiltinModule?: (id: string) => unknown };
  const mod = p.getBuiltinModule?.("node:sqlite") as
    | { DatabaseSync: new (file: string) => DB }
    | undefined;
  if (!mod) {
    throw new Error("This Node.js version has no built-in SQLite. Install Node 22.13 or newer.");
  }
  const dir = path.join(process.cwd(), "data");
  fs.mkdirSync(dir, { recursive: true });
  const db = new mod.DatabaseSync(path.join(dir, "seatnaija.db"));
  db.exec(SCHEMA);

  ensureColumn(db, "bookings", "checked_in_at", "checked_in_at INTEGER");
  ensureColumn(db, "bookings", "show_date", "show_date TEXT");
  ensureColumn(db, "bookings", "discount", "discount INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "bookings", "promo_code", "promo_code TEXT");
  ensureColumn(db, "bookings", "payment_method", "payment_method TEXT");

  ensureColumn(db, "cinema_leads", "status", "status TEXT NOT NULL DEFAULT 'new'");
  ensureColumn(db, "cinema_leads", "notes", "notes TEXT");
  ensureColumn(db, "cinema_leads", "updated_at", "updated_at INTEGER");

  seedCatalog(db);
  rollSampleSchedule(db);
  return db;
}

export function getDb(): DB {
  const db = (g.__seatnaijaDb ??= open());
  rollSampleSchedule(db);
  return db;
}

// Runs fn inside one all-or-nothing database transaction.
export function tx<T>(fn: (db: DB) => T): T {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn(db);
    db.exec("COMMIT");
    return result;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
