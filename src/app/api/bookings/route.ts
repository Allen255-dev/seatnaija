import { NextResponse } from "next/server";
import { createBooking, getBookings, isValidSessionId } from "@/lib/bookingService";
import { noStore, readJson, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return safe(async () => {
    const { showtimeId, sessionId, name, email, phone, promoCode, paymentMethod } = await readJson(req);
    if (typeof showtimeId !== "string" || !isValidSessionId(sessionId)) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }
    const r = createBooking({ showtimeId, sessionId, name, email, phone, promoCode, paymentMethod });
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
    return NextResponse.json(
      {
        ref: r.ref,
        seats: r.seats,
        subtotal: r.subtotal,
        fee: r.fee,
        discount: r.discount,
        promoCode: r.promoCode,
        total: r.total,
      },
      { status: 201, headers: noStore }
    );
  });
}

export async function GET(req: Request) {
  return safe(async () => {
    const refs = (new URL(req.url).searchParams.get("refs") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    return NextResponse.json({ tickets: getBookings(refs) }, { headers: noStore });
  });
}
