import { NextResponse } from "next/server";
import { listShowtimes } from "@/lib/catalogService";
import { noStore, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return safe(async () => {
    const sp = new URL(req.url).searchParams;
    const dayParam = sp.get("day");
    const day = dayParam !== null && dayParam !== "" ? Number(dayParam) : null;
    const showtimes = listShowtimes({
      movieId: sp.get("movieId"),
      cinemaId: sp.get("cinemaId"),
      city: sp.get("city"),
      showDate: sp.get("date"),
      day,
    });
    return NextResponse.json({ showtimes }, { headers: noStore });
  });
}
