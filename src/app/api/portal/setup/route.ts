import { NextResponse } from "next/server";
import { COOKIE, SESSION_MS, acceptStaffInvite, getValidInvite } from "@/lib/staffAuth";
import { noStore, readJson, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return safe(async () => {
    const token = new URL(req.url).searchParams.get("token")?.trim() ?? "";
    const invite = getValidInvite(token);
    if (!invite) {
      return NextResponse.json(
        { error: "This signup link is invalid, expired, or has already been used." },
        { status: 404, headers: noStore }
      );
    }
    return NextResponse.json(
      {
        name: invite.name,
        email: invite.email,
        cinemaName: invite.cinemaName,
        cinemaCity: invite.cinemaCity,
        roleLabel: invite.roleLabel,
        expiresAt: invite.expiresAt,
      },
      { headers: noStore }
    );
  });
}

export async function POST(req: Request) {
  return safe(async () => {
    const body = await readJson(req);
    const token = typeof body.token === "string" ? body.token.trim() : "";
    const name = typeof body.name === "string" ? body.name : "";
    const password = typeof body.password === "string" ? body.password : "";

    const r = acceptStaffInvite(token, name, password);
    if (!r.ok) {
      return NextResponse.json({ error: r.error }, { status: r.status, headers: noStore });
    }

    const res = NextResponse.json({ ok: true, email: r.email }, { headers: noStore });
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
