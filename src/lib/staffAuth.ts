import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getDb } from "./db";

export const COOKIE = "sn_staff";
export const SESSION_MS = 12 * 60 * 60 * 1000;

export type Staff = {
  id: number;
  email: string;
  name: string;
  role: "admin" | "cinema";
  cinemaId: string | null;
  isOwner: boolean;
};

const sha = (t: string) => createHash("sha256").update(t).digest("hex");

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [alg, salt, hash] = stored.split("$");
  if (alg !== "scrypt" || !salt || !hash) return false;
  const test = scryptSync(password, salt, 64);
  const known = Buffer.from(hash, "hex");
  return test.length === known.length && timingSafeEqual(test, known);
}

export function createSession(staffId: number): string {
  const db = getDb();
  db.prepare("DELETE FROM staff_sessions WHERE expires_at <= ?").run(Date.now());
  const token = randomBytes(32).toString("hex");
  db.prepare("INSERT INTO staff_sessions (token_hash, staff_id, expires_at) VALUES (?, ?, ?)").run(
    sha(token),
    staffId,
    Date.now() + SESSION_MS
  );
  return token;
}

export function destroySession(token: string) {
  getDb().prepare("DELETE FROM staff_sessions WHERE token_hash = ?").run(sha(token));
}

export async function getStaff(): Promise<Staff | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const row = getDb()
    .prepare(
      `SELECT s.id, s.email, s.name, s.role, s.cinema_id, s.is_owner
       FROM staff_sessions x JOIN staff s ON s.id = x.staff_id
       WHERE x.token_hash = ? AND x.expires_at > ?`
    )
    .get(sha(token), Date.now());
  if (!row) return null;
  return {
    id: Number(row.id),
    email: String(row.email),
    name: String(row.name),
    role: row.role === "admin" ? "admin" : "cinema",
    cinemaId: row.cinema_id ? String(row.cinema_id) : null,
    isOwner: Number(row.is_owner ?? 0) === 1,
  };
}
