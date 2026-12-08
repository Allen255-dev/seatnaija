import { NextResponse } from "next/server";
import { getCinema, getMovie, getShowtime } from "@/lib/catalogService";
import { noStore, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return safe(async () => {
    const { id } = await ctx.params;
    const showtime = getShowtime(id);
    if (!showtime) return NextResponse.json({ error: "Showtime not found." }, { status: 404 });
    const movie = getMovie(showtime.movieId);
    const cinema = getCinema(showtime.cinemaId);
    if (!movie || !cinema) return NextResponse.json({ error: "Showtime not found." }, { status: 404 });
    return NextResponse.json({ showtime, movie, cinema }, { headers: noStore });
  });
}
