import { DatabaseSync } from "node:sqlite";
import { randomBytes, scryptSync } from "node:crypto";
import fs from "node:fs";

const DEFAULT_CINEMAS = [
  "grand-screen-jabi",
  "unity-cinema-wuse",
  "palm-cinemas-lekki",
  "harbour-cinemas-gra",
  "silverbird-jabi-lake-mall",
  "genesis-deluxe-ceddi-plaza",
];

const name = (process.env.STAFF_NAME || "").trim();
const email = (process.env.STAFF_EMAIL || "").trim().toLowerCase();
const role = (process.env.STAFF_ROLE || "").trim();
const cinemaId = (process.env.STAFF_CINEMA || "").trim();
const password = process.env.STAFF_PASSWORD || "";

if (name.length < 2) throw new Error("Enter a name.");
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email.");
if (role !== "admin" && role !== "cinema") throw new Error('Role must be "admin" or "cinema".');
if (password.length < 8) throw new Error("Password must be at least 8 characters.");

fs.mkdirSync("data", { recursive: true });
const db = new DatabaseSync("data/seatnaija.db");
db.exec(`
  PRAGMA busy_timeout = 5000;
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
`);

let validCinemas = DEFAULT_CINEMAS;
try {
  const rows = db.prepare("SELECT id FROM cinemas").all();
  if (rows.length > 0) validCinemas = rows.map((r) => String(r.id));
} catch {}

if (role === "cinema" && !validCinemas.includes(cinemaId)) {
  throw new Error("Cinema id must be one of: " + validCinemas.join(", "));
}

const salt = randomBytes(16).toString("hex");
const hash = scryptSync(password, salt, 64).toString("hex");
db.prepare(
  `INSERT INTO staff (email, name, password_hash, role, cinema_id, created_at)
   VALUES (?, ?, ?, ?, ?, ?)
   ON CONFLICT(email) DO UPDATE SET name = excluded.name, password_hash = excluded.password_hash,
     role = excluded.role, cinema_id = excluded.cinema_id`
).run(email, name, `scrypt$${salt}$${hash}`, role, role === "cinema" ? cinemaId : null, Date.now());

console.log(`Saved ${role} account for ${email}`);
