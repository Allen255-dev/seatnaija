import { NextResponse } from "next/server";
import { getCinemaStatsMap, listCinemas, listCities } from "@/lib/catalogService";
import { noStore, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return safe(async () => {
    const city = new URL(req.url).searchParams.get("city");
    const cinemas = listCinemas({ city });
    const stats = getCinemaStatsMap();
    return NextResponse.json(
      {
        cities: listCities(),
        cinemas: cinemas.map((c) => ({
          ...c,
          stats: stats[c.id] ?? { todayShows: 0, moviesCount: 0 },
        })),
      },
      { headers: noStore }
    );
  });
}
