import { NextResponse } from "next/server";
import { COOKIE, SESSION_MS, createSession } from "@/lib/staffAuth";
import { registerCinemaAccount } from "@/lib/portalService";
import { readJson, safe } from "@/lib/http";
import { clientIp, createRateLimiter } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

const limited = createRateLimiter(5, 60_000);

export async function POST(req: Request) {
  return safe(async () => {
    if (limited(clientIp(req))) {
      return NextResponse.json(
        { error: "Too many sign-up attempts. Please wait a minute and try again." },
        { status: 429 }
      );
    }

    const body = await readJson(req);
    const r = registerCinemaAccount({
      cinema: body.cinema,
      city: body.city,
      area: body.area,
      address: body.address,
      cacNumber: body.cacNumber,
      mapsUrl: body.mapsUrl,
      hallsCount: body.hallsCount,
      basePrice: body.basePrice,
      name: body.name,
      phone: body.phone,
      email: body.email,
      password: body.password,
      acceptedTerms: body.acceptedTerms,
    });
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });

    const token = createSession(r.staffId);
    const res = NextResponse.json({ ok: true, cinemaId: r.cinemaId }, { status: 201 });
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
