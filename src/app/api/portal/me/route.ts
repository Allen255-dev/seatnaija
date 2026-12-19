import { NextResponse } from "next/server";
import { getStaff } from "@/lib/staffAuth";
import { allowedCinemas } from "@/lib/portalService";
import { noStore, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  return safe(async () => {
    const staff = await getStaff();
    if (!staff) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    return NextResponse.json(
      {
        staff: {
          name: staff.name,
          email: staff.email,
          role: staff.role,
          cinemaId: staff.cinemaId,
          isOwner: staff.isOwner,
        },
        cinemas: allowedCinemas(staff).map((c) => ({ id: c.id, name: c.name, city: c.city })),
      },
      { headers: noStore }
    );
  });
}
