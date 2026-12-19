import { NextResponse } from "next/server";
import { getStaff } from "@/lib/staffAuth";
import { setCinemaActiveStatus, updateCinemaPayout, upsertCinema, verifyCinemaStatus } from "@/lib/portalService";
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
      hallsCount: body.hallsCount,
      active: body.active,
      verified: body.verified,
      cacNumber: body.cacNumber,
      mapsUrl: body.mapsUrl,
      paystackSubaccount: body.paystackSubaccount,
    });
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
    return NextResponse.json({ cinema: r.cinema }, { status: 201, headers: noStore });
  });
}

export async function PATCH(req: Request) {
  return safe(async () => {
    const staff = await getStaff();
    if (!staff) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    const body = await readJson(req);
    const cinemaId = typeof body.cinemaId === "string" ? body.cinemaId.trim() : staff.cinemaId ?? "";
    if (typeof body.verified === "boolean") {
      const vr = verifyCinemaStatus(staff, cinemaId, body.verified);
      if (!vr.ok) return NextResponse.json({ error: vr.error }, { status: vr.status });
      return NextResponse.json({ verified: body.verified }, { headers: noStore });
    }
    if (typeof body.active === "boolean") {
      const ar = setCinemaActiveStatus(staff, cinemaId, body.active);
      if (!ar.ok) return NextResponse.json({ error: ar.error }, { status: ar.status });
      return NextResponse.json({ active: body.active }, { headers: noStore });
    }
    const r = updateCinemaPayout(staff, cinemaId, body.paystackSubaccount);
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
    return NextResponse.json({ paystackSubaccount: r.paystackSubaccount }, { headers: noStore });
  });
}
