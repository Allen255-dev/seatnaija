import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getDb, tx } from "./db";

export const COOKIE = "sn_staff";
export const SESSION_MS = 12 * 60 * 60 * 1000;
export const INVITE_MS = 7 * 24 * 60 * 60 * 1000;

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

export function createStaffInvite(staffId: number, email: string, cinemaId: string): string {
  const db = getDb();
  const now = Date.now();
  db.prepare("DELETE FROM staff_invites WHERE expires_at <= ? AND used_at IS NULL").run(now);
  const token = randomBytes(32).toString("base64url");
  db.prepare(
    `INSERT INTO staff_invites (token_hash, staff_id, email, cinema_id, expires_at, used_at, created_at)
     VALUES (?, ?, ?, ?, ?, NULL, ?)`
  ).run(sha(token), staffId, email.toLowerCase(), cinemaId, now + INVITE_MS, now);
  return token;
}

export function getValidInvite(token: string) {
  if (!token || token.length < 20 || token.length > 120) return null;
  const row = getDb()
    .prepare(
      `SELECT i.staff_id, i.email, i.cinema_id, i.expires_at,
              s.name AS staff_name, s.is_owner,
              c.name AS cinema_name, c.city AS cinema_city
       FROM staff_invites i
       JOIN staff s ON s.id = i.staff_id
       LEFT JOIN cinemas c ON c.id = i.cinema_id
       WHERE i.token_hash = ? AND i.used_at IS NULL AND i.expires_at > ?`
    )
    .get(sha(token), Date.now());
  if (!row) return null;
  return {
    staffId: Number(row.staff_id),
    email: String(row.email),
    cinemaId: String(row.cinema_id),
    cinemaName: String(row.cinema_name || "Partner Cinema"),
    cinemaCity: String(row.cinema_city || ""),
    name: String(row.staff_name || ""),
    roleLabel: Number(row.is_owner ?? 0) === 1 ? "Cinema Owner" : "Door Scanner",
    expiresAt: Number(row.expires_at),
  };
}

export function acceptStaffInvite(token: string, name: string, password: string) {
  const cleanName = name.trim().slice(0, 80);
  if (cleanName.length < 2) {
    return { ok: false as const, status: 400, error: "Enter your full name." };
  }
  if (password.length < 8) {
    return { ok: false as const, status: 400, error: "Password must be at least 8 characters." };
  }
  const now = Date.now();
  const hash = sha(token);

  return tx((tdb) => {
    const inv = tdb
      .prepare(
        `SELECT staff_id, email FROM staff_invites
         WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?`
      )
      .get(hash, now);
    if (!inv) {
      return {
        ok: false as const,
        status: 400,
        error: "This signup link is invalid, expired, or has already been used.",
      };
    }
    const staffId = Number(inv.staff_id);
    tdb
      .prepare("UPDATE staff SET name = ?, password_hash = ? WHERE id = ?")
      .run(cleanName, hashPassword(password), staffId);
    tdb
      .prepare("UPDATE staff_invites SET used_at = ? WHERE token_hash = ?")
      .run(now, hash);
    const sessionToken = randomBytes(32).toString("hex");
    tdb
      .prepare("INSERT INTO staff_sessions (token_hash, staff_id, expires_at) VALUES (?, ?, ?)")
      .run(sha(sessionToken), staffId, now + SESSION_MS);
    return { ok: true as const, sessionToken, email: String(inv.email) };
  });
}

export function claimApprovedAccount(
  email: string,
  cacNumber: string,
  name: string,
  password: string
) {
  const cleanEmail = email.trim().toLowerCase();
  const cleanCac = cacNumber.trim().toUpperCase();
  const cleanName = name.trim().slice(0, 80);

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { ok: false as const, status: 400, error: "Enter a valid email address." };
  }
  if (cleanCac.length < 3) {
    return { ok: false as const, status: 400, error: "Enter your registered CAC number." };
  }
  if (cleanName.length < 2) {
    return { ok: false as const, status: 400, error: "Enter your full name." };
  }
  if (password.length < 8) {
    return { ok: false as const, status: 400, error: "Password must be at least 8 characters." };
  }

  const now = Date.now();
  return tx((tdb) => {
    const row = tdb
      .prepare(
        `SELECT s.id, s.email, c.name AS cinema_name
         FROM staff s
         JOIN cinemas c ON c.id = s.cinema_id
         WHERE lower(s.email) = ?
           AND s.role = 'cinema'
           AND c.verified = 1
           AND upper(c.cac_number) = ?
         LIMIT 1`
      )
      .get(cleanEmail, cleanCac);

    if (!row) {
      return {
        ok: false as const,
        status: 404,
        error:
          "No approved cinema account matched that email and CAC number. Make sure your application has been approved first.",
      };
    }

    const staffId = Number(row.id);
    const pendingInvite = tdb
      .prepare(
        `SELECT token_hash FROM staff_invites
         WHERE staff_id = ? AND used_at IS NULL
         LIMIT 1`
      )
      .get(staffId);

    if (!pendingInvite) {
      return {
        ok: false as const,
        status: 409,
        error: "This account has already been set up. Please sign in with your email and password.",
      };
    }

    tdb
      .prepare("UPDATE staff SET name = ?, password_hash = ? WHERE id = ?")
      .run(cleanName, hashPassword(password), staffId);
    tdb
      .prepare("UPDATE staff_invites SET used_at = ? WHERE staff_id = ? AND used_at IS NULL")
      .run(now, staffId);

    const sessionToken = randomBytes(32).toString("hex");
    tdb
      .prepare("INSERT INTO staff_sessions (token_hash, staff_id, expires_at) VALUES (?, ?, ?)")
      .run(sha(sessionToken), staffId, now + SESSION_MS);

    return {
      ok: true as const,
      sessionToken,
      email: String(row.email),
      cinemaName: String(row.cinema_name || "Partner Cinema"),
    };
  });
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
