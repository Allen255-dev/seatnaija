import { NextResponse } from "next/server";
import { getStaff } from "@/lib/staffAuth";
import { upsertCinema } from "@/lib/portalService";
import { noStore, readJson, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return safe(async () => {
    const staff = await getStaff();
    if (!staff) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    const body = await readJson(req);
    const r = upsertCinema(staff, {
      id: body.id,
      name: body.name,
      city: body.city,
      area: body.area,
      address: body.address,
      amenities: body.amenities,
      basePrice: body.basePrice,
      active: body.active,
    });
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
    return NextResponse.json({ cinema: r.cinema }, { status: 201, headers: noStore });
  });
}
