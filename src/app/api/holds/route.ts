import { NextResponse } from "next/server";
import { createHold, isValidSessionId, releaseHold } from "@/lib/bookingService";
import { noStore, readJson, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return safe(async () => {
    const { showtimeId, sessionId, seats } = await readJson(req);
    if (typeof showtimeId !== "string" || !isValidSessionId(sessionId)) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }
    const r = createHold(showtimeId, sessionId, seats);
    if (!r.ok) {
      return NextResponse.json({ error: r.error, conflicts: r.conflicts }, { status: r.status });
    }
    return NextResponse.json({ seats: r.seats, expiresAt: r.expiresAt }, { headers: noStore });
  });
}

export async function DELETE(req: Request) {
  return safe(async () => {
    const { showtimeId, sessionId } = await readJson(req);
    if (typeof showtimeId !== "string" || !isValidSessionId(sessionId)) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }
    releaseHold(showtimeId, sessionId);
    return NextResponse.json({ released: true });
  });
}
