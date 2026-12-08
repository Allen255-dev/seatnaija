import { NextResponse } from "next/server";
import { getMovie, listCinemas, listShowtimes } from "@/lib/catalogService";
import { noStore, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return safe(async () => {
    const { id } = await ctx.params;
    const movie = getMovie(id);
    if (!movie) return NextResponse.json({ error: "Movie not found." }, { status: 404 });
    const showtimes = listShowtimes({ movieId: id });
    const cinemas = listCinemas();
    return NextResponse.json({ movie, showtimes, cinemas }, { headers: noStore });
  });
}
