import { NextResponse } from "next/server";
import { COOKIE, SESSION_MS, claimApprovedAccount } from "@/lib/staffAuth";
import { noStore, readJson, safe } from "@/lib/http";
import { clientIp, createRateLimiter } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

const limited = createRateLimiter(10, 60_000);

export async function POST(req: Request) {
  return safe(async () => {
    if (limited(clientIp(req))) {
      return NextResponse.json(
        { error: "Too many tries. Please wait a minute and try again." },
        { status: 429, headers: noStore }
      );
    }

    const body = await readJson(req);
    const email = typeof body.email === "string" ? body.email : "";
    const cacNumber = typeof body.cacNumber === "string" ? body.cacNumber : "";
    const name = typeof body.name === "string" ? body.name : "";
    const password = typeof body.password === "string" ? body.password : "";

    const r = claimApprovedAccount(email, cacNumber, name, password);
    if (!r.ok) {
      return NextResponse.json({ error: r.error }, { status: r.status, headers: noStore });
    }

    const res = NextResponse.json(
      { ok: true, email: r.email, cinemaName: r.cinemaName },
      { headers: noStore }
    );
    res.cookies.set(COOKIE, r.sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: SESSION_MS / 1000,
    });
    return res;
  });
}
