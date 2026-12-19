import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { COOKIE, SESSION_MS, createSession, verifyPassword } from "@/lib/staffAuth";
import { readJson, safe } from "@/lib/http";
import { clientIp, createRateLimiter } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

const limited = createRateLimiter(10, 60_000);

export async function POST(req: Request) {
  return safe(async () => {
    if (limited(clientIp(req))) {
      return NextResponse.json(
        { error: "Too many tries. Please wait a minute and try again." },
        { status: 429 }
      );
    }
    const { email, password } = await readJson(req);
    if (typeof email !== "string" || typeof password !== "string") {
      return NextResponse.json({ error: "Enter your email and password." }, { status: 400 });
    }
    const row = getDb()
      .prepare("SELECT id, role, password_hash FROM staff WHERE lower(email) = ?")
      .get(email.trim().toLowerCase());
    if (!row || !verifyPassword(password, String(row.password_hash))) {
      return NextResponse.json({ error: "Wrong email or password." }, { status: 401 });
    }
    const token = createSession(Number(row.id));
    const res = NextResponse.json({ ok: true, staff: { role: String(row.role) } });
    res.cookies.set(COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: SESSION_MS / 1000,
    });
    return res;
  });
}
