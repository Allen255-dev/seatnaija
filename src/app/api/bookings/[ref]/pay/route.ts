import { NextResponse } from "next/server";
import { isValidSessionId, markPaid } from "@/lib/bookingService";
import { sendTicketEmail } from "@/lib/email";
import { isPaystackMode } from "@/lib/paystack";
import { readJson, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

// DEMO payment. Replaced by the Paystack webhook/verify, which calls markPaid() too.
export async function POST(req: Request, ctx: { params: Promise<{ ref: string }> }) {
  return safe(async () => {
    if (isPaystackMode()) {
      return NextResponse.json({ error: "Demo payments are switched off." }, { status: 403 });
    }
    const { ref } = await ctx.params;
    const { sessionId, paymentMethod } = await readJson(req);
    if (!isValidSessionId(sessionId)) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }
    const method =
      typeof paymentMethod === "string" && paymentMethod.trim() ? paymentMethod.trim().slice(0, 30) : "card";
    const r = markPaid(ref, {
      provider: "demo",
      providerRef: "DEMO-" + ref,
      sessionId,
      paymentMethod: method,
    });
    if (!r.ok) {
      return NextResponse.json({ error: r.error, conflicts: r.conflicts }, { status: r.status });
    }
    void sendTicketEmail({
      to: r.ticket.email,
      name: r.ticket.name,
      ref: r.ticket.ref,
      movieTitle: r.ticket.movieTitle,
      cinemaName: r.ticket.cinemaName,
      dateLabel: r.ticket.dateLabel,
      time: r.ticket.time,
      seats: r.ticket.seats,
      total: r.ticket.total,
    });
    return NextResponse.json({ ticket: r.ticket });
  });
}
