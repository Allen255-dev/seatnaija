import { NextResponse } from "next/server";
import { getShowtime } from "@/lib/api";
import { getAvailability, isValidSessionId } from "@/lib/bookingService";
import { noStore, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return safe(async () => {
    const { id } = await ctx.params;
    if (!getShowtime(id)) {
      return NextResponse.json({ error: "Showtime not found." }, { status: 404 });
    }
    const session = new URL(req.url).searchParams.get("session") ?? "";
    const data = getAvailability(id, isValidSessionId(session) ? session : "none");
    return NextResponse.json(data, { headers: noStore });
  });
}
