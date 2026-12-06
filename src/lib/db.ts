import fs from "node:fs";
import path from "node:path";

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
  PRAGMA busy_timeout = 5000;

  CREATE TABLE IF NOT EXISTS holds (
    showtime_id TEXT NOT NULL,
    seat TEXT NOT NULL,
    session_id TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    PRIMARY KEY (showtime_id, seat)
  );
  CREATE INDEX IF NOT EXISTS idx_holds_session ON holds (session_id, showtime_id);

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
    time TEXT NOT NULL,
    seats TEXT NOT NULL,
    subtotal INTEGER NOT NULL,
    fee INTEGER NOT NULL,
    total INTEGER NOT NULL,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at INTEGER NOT NULL,
    paid_at INTEGER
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
    created_at INTEGER
  );
`;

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

  // migration: record when a ticket was scanned in
  const cols = db.prepare("PRAGMA table_info(bookings)").all();
  if (!cols.some((c) => c.name === "checked_in_at")) {
    db.exec("ALTER TABLE bookings ADD COLUMN checked_in_at INTEGER");
  }
  return db;
}

export function getDb(): DB {
  return (g.__seatnaijaDb ??= open());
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
