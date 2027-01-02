import { NextResponse } from "next/server";
import { getStaff } from "@/lib/staffAuth";
import { getGuests } from "@/lib/portalService";
import { noStore, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return safe(async () => {
    const staff = await getStaff();
    if (!staff) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    if (staff.role === "admin") {
      return NextResponse.json(
        { error: "Platform admins cannot access cinema guest lists." },
        { status: 403 }
      );
    }
    const showtime = new URL(req.url).searchParams.get("showtime") ?? "";
    const data = getGuests(staff, showtime);
    if (!data) return NextResponse.json({ error: "Showtime not found." }, { status: 404 });
    return NextResponse.json(data, { headers: noStore });
  });
}
