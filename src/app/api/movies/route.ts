import { NextResponse } from "next/server";
import { getLowestPriceByMovie, listMovies } from "@/lib/catalogService";
import { noStore, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return safe(async () => {
    const sp = new URL(req.url).searchParams;
    const movies = listMovies({
      status: sp.get("status"),
      q: sp.get("q"),
      genre: sp.get("genre"),
      city: sp.get("city"),
    });
    const minPrices = getLowestPriceByMovie();
    return NextResponse.json(
      {
        movies: movies.map((m) => ({
          ...m,
          minPrice: minPrices[m.id] ?? null,
        })),
      },
      { headers: noStore }
    );
  });
}
