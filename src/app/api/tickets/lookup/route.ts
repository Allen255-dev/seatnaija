import { NextResponse } from "next/server";
import { getBookings, lookupTickets } from "@/lib/bookingService";
import { noStore, readJson, safe } from "@/lib/http";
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
    const { email, phone, ref } = await readJson(req);
    if (typeof ref === "string" && ref.trim()) {
      const normalized = ref.trim().toUpperCase();
      if (!/^SN-[A-Z0-9]{6,20}$/.test(normalized)) {
        return NextResponse.json(
          { error: "Enter a valid reference code (e.g. SN-K7P2XQ9M4T)." },
          { status: 400 }
        );
      }
      const tickets = getBookings([normalized])
        .filter((t) => t.status === "paid")
        .map((t) => ({ ...t, email: "" }));
      return NextResponse.json({ tickets }, { headers: noStore });
    }
    if (typeof email !== "string" || typeof phone !== "string") {
      return NextResponse.json({ error: "Enter your email and phone number." }, { status: 400 });
    }
    return NextResponse.json({ tickets: lookupTickets(email, phone) }, { headers: noStore });
  });
}
