import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { COOKIE, destroySession } from "@/lib/staffAuth";
import { safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST() {
  return safe(async () => {
    const jar = await cookies();
    const token = jar.get(COOKIE)?.value;
    if (token && /^[a-f0-9]{64}$/.test(token)) destroySession(token);
    const res = NextResponse.json({ ok: true });
    res.cookies.set(COOKIE, "", { path: "/", maxAge: 0 });
    return res;
  });
}
