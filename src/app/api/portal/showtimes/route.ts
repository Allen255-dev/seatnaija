import { NextResponse } from "next/server";
import { getStaff } from "@/lib/staffAuth";
import { createPortalShowtime } from "@/lib/portalService";
import { noStore, readJson, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return safe(async () => {
    const staff = await getStaff();
    if (!staff) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    const body = await readJson(req);
    const r = createPortalShowtime(staff, {
      movieId: body.movieId,
      cinemaId: body.cinemaId,
      showDate: body.showDate,
      time: body.time,
      hall: body.hall,
      format: body.format,
      price: body.price,
    });
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
    return NextResponse.json({ showtime: r.showtime }, { status: 201, headers: noStore });
  });
}
