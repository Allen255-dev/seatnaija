import { NextResponse } from "next/server";
import { getCinema, listMovies, listShowtimes } from "@/lib/catalogService";
import { noStore, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return safe(async () => {
    const { id } = await ctx.params;
    const cinema = getCinema(id);
    if (!cinema) return NextResponse.json({ error: "Cinema not found." }, { status: 404 });
    const showtimes = listShowtimes({ cinemaId: id });
    const movieIds = new Set(showtimes.map((s) => s.movieId));
    const movies = listMovies().filter((m) => movieIds.has(m.id));
    return NextResponse.json({ cinema, showtimes, movies }, { headers: noStore });
  });
}
