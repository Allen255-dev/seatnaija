import { randomBytes, scryptSync } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { cities as seedCities } from "@/data/cinemas";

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

  CREATE TABLE IF NOT EXISTS staff_invites (
    token_hash TEXT PRIMARY KEY,
    staff_id INTEGER NOT NULL,
    email TEXT NOT NULL,
    cinema_id TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    used_at INTEGER,
    created_at INTEGER NOT NULL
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
  db.exec("BEGIN IMMEDIATE");
  try {
    const ins = db.prepare(
      `INSERT INTO cities (slug, name, sort_order) VALUES (?, ?, ?)
       ON CONFLICT(slug) DO UPDATE SET name = excluded.name, sort_order = excluded.sort_order`
    );
    seedCities.forEach((c, i) => ins.run(c.slug, c.name, i));
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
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
  ensureColumn(db, "cinema_leads", "area", "area TEXT");
  ensureColumn(db, "cinema_leads", "address", "address TEXT");
  ensureColumn(db, "cinema_leads", "cac_number", "cac_number TEXT");
  ensureColumn(db, "cinema_leads", "maps_url", "maps_url TEXT");
  ensureColumn(db, "cinema_leads", "halls_count", "halls_count INTEGER");
  ensureColumn(db, "cinema_leads", "registered_business_name", "registered_business_name TEXT");
  ensureColumn(db, "cinema_leads", "business_phone", "business_phone TEXT");
  ensureColumn(db, "cinema_leads", "business_email", "business_email TEXT");
  ensureColumn(db, "cinema_leads", "owner_name", "owner_name TEXT");
  ensureColumn(db, "cinema_leads", "owner_phone", "owner_phone TEXT");
  ensureColumn(db, "cinema_leads", "owner_email", "owner_email TEXT");
  ensureColumn(db, "cinema_leads", "signatory_name", "signatory_name TEXT");
  ensureColumn(db, "cinema_leads", "signatory_role", "signatory_role TEXT");
  ensureColumn(db, "cinema_leads", "signatory_phone", "signatory_phone TEXT");
  ensureColumn(db, "cinema_leads", "signatory_email", "signatory_email TEXT");
  ensureColumn(db, "cinema_leads", "bank_name", "bank_name TEXT");
  ensureColumn(db, "cinema_leads", "account_number", "account_number TEXT");
  ensureColumn(db, "cinema_leads", "account_name", "account_name TEXT");
  ensureColumn(db, "cinema_leads", "ticket_prices", "ticket_prices TEXT");
  ensureColumn(db, "cinema_leads", "usual_showtimes", "usual_showtimes TEXT");
  ensureColumn(db, "cinema_leads", "online_seats_allocation", "online_seats_allocation TEXT");
  ensureColumn(db, "cinema_leads", "branches_json", "branches_json TEXT");
  ensureColumn(db, "cinema_leads", "halls_json", "halls_json TEXT");
  ensureColumn(db, "cinema_leads", "scanners_json", "scanners_json TEXT");
  ensureColumn(db, "cinema_leads", "cac_certificate_path", "cac_certificate_path TEXT");
  ensureColumn(db, "cinema_leads", "cac_certificate_name", "cac_certificate_name TEXT");
  ensureColumn(db, "cinema_leads", "signed_agreement_path", "signed_agreement_path TEXT");
  ensureColumn(db, "cinema_leads", "signed_agreement_name", "signed_agreement_name TEXT");
  ensureColumn(db, "cinemas", "paystack_subaccount", "paystack_subaccount TEXT");
  ensureColumn(db, "cinemas", "bank_name", "bank_name TEXT");
  ensureColumn(db, "cinemas", "bank_code", "bank_code TEXT");
  ensureColumn(db, "cinemas", "account_number", "account_number TEXT");
  ensureColumn(db, "cinemas", "account_name", "account_name TEXT");
  ensureColumn(db, "cinemas", "cac_number", "cac_number TEXT");
  ensureColumn(db, "cinemas", "maps_url", "maps_url TEXT");
  ensureColumn(db, "cinemas", "verified", "verified INTEGER NOT NULL DEFAULT 1");
  ensureColumn(db, "staff", "is_owner", "is_owner INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "movies", "cinema_id", "cinema_id TEXT");

  seedCatalog(db);
  bootstrapAdmin(db);
  return db;
}

function bootstrapAdmin(db: DB) {
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "";
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) return;
  const hasAdmin = db.prepare("SELECT 1 FROM staff WHERE role = 'admin' LIMIT 1").get();
  if (hasAdmin) return;
  const existing = db.prepare("SELECT 1 FROM staff WHERE lower(email) = ?").get(email);
  if (existing) return;
  const name = (process.env.ADMIN_NAME || "SeatNaija Owner").trim().slice(0, 80) || "SeatNaija Owner";
  const salt = randomBytes(16).toString("hex");
  const hash = `scrypt$${salt}$${scryptSync(password, salt, 64).toString("hex")}`;
  db.prepare(
    `INSERT INTO staff (email, name, password_hash, role, cinema_id, is_owner, created_at)
     VALUES (?, ?, ?, 'admin', NULL, 1, ?)`
  ).run(email, name, hash, Date.now());
}

export function getDb(): DB {
  const db = (g.__seatnaijaDb ??= open());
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
