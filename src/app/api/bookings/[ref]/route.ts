import { NextResponse } from "next/server";
import { cancelPendingBooking, getBookings, isValidSessionId } from "@/lib/bookingService";
import { noStore, readJson, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ ref: string }> }) {
  return safe(async () => {
    const { ref } = await ctx.params;
    const [ticket] = getBookings([ref]);
    if (!ticket) return NextResponse.json({ error: "Ticket not found." }, { status: 404 });
    return NextResponse.json({ ticket: { ...ticket, email: "" } }, { headers: noStore });
  });
}

export async function DELETE(req: Request, ctx: { params: Promise<{ ref: string }> }) {
  return safe(async () => {
    const { ref } = await ctx.params;
    const { sessionId } = await readJson(req);
    if (!isValidSessionId(sessionId)) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }
    const r = cancelPendingBooking(ref, sessionId);
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
    return NextResponse.json({ cancelled: true }, { headers: noStore });
  });
}
