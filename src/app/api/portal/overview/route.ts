import { NextResponse } from "next/server";
import { getStaff } from "@/lib/staffAuth";
import { getOverview } from "@/lib/portalService";
import { noStore, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return safe(async () => {
    const staff = await getStaff();
    if (!staff) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    const cinemaId = new URL(req.url).searchParams.get("cinema");
    const data = getOverview(staff, cinemaId);
    if (!data) return NextResponse.json({ error: "No cinema linked to this account." }, { status: 404 });
    return NextResponse.json(data, { headers: noStore });
  });
}
