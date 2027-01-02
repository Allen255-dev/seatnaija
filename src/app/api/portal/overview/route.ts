import { NextResponse } from "next/server";
import { getStaff } from "@/lib/staffAuth";
import { getOverview } from "@/lib/portalService";
import { noStore, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return safe(async () => {
    const staff = await getStaff();
    if (!staff) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    if (staff.role === "admin") {
      return NextResponse.json(
        { error: "Platform admins cannot access cinema accounts. Use /admin instead." },
        { status: 403 }
      );
    }
    const sp = new URL(req.url).searchParams;
    const cinemaId = sp.get("cinema");
    const day = sp.get("day") ?? "today";
    const data = getOverview(staff, cinemaId, day);
    if (!data) return NextResponse.json({ error: "No cinema linked to this account." }, { status: 404 });
    return NextResponse.json(data, { headers: noStore });
  });
}
