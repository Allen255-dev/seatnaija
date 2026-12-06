import { NextResponse } from "next/server";
import { lookupTickets } from "@/lib/bookingService";
import { noStore, readJson, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

// Basic brute-force guard: 8 tries per minute per visitor.
const hits = new Map<string, number[]>();
function limited(key: string): boolean {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < 60_000);
  list.push(now);
  hits.set(key, list);
  return list.length > 8;
}

export async function POST(req: Request) {
  return safe(async () => {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
    if (limited(ip)) {
      return NextResponse.json(
        { error: "Too many tries. Please wait a minute and try again." },
        { status: 429 }
      );
    }
    const { email, phone } = await readJson(req);
    if (typeof email !== "string" || typeof phone !== "string") {
      return NextResponse.json({ error: "Enter your email and phone number." }, { status: 400 });
    }
    return NextResponse.json({ tickets: lookupTickets(email, phone) }, { headers: noStore });
  });
}
