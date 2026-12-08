import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { listCinemas, listCities, listMovies, listShowtimes } from "@/lib/catalogService";
import { isPaystackMode } from "@/lib/paystack";
import { lagosIsoDate } from "@/utils/dates";
import { noStore, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  return safe(async () => {
    const db = getDb();
    const ok = db.prepare("SELECT 1 AS ok").get();
    return NextResponse.json(
      {
        ok: Number(ok?.ok) === 1,
        paymentMode: isPaystackMode() ? "paystack" : "demo",
        todayLagos: lagosIsoDate(0),
        counts: {
          cities: listCities().length,
          cinemas: listCinemas().length,
          movies: listMovies().length,
          upcomingShowtimes: listShowtimes().length,
        },
      },
      { headers: noStore }
    );
  });
}
