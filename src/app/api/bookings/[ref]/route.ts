import { NextResponse } from "next/server";
import { getBookings } from "@/lib/bookingService";
import { noStore, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ ref: string }> }) {
  return safe(async () => {
    const { ref } = await ctx.params;
    const [ticket] = getBookings([ref]);
    if (!ticket) return NextResponse.json({ error: "Ticket not found." }, { status: 404 });
    return NextResponse.json({ ticket: { ...ticket, email: "" } }, { headers: noStore });
  });
}
