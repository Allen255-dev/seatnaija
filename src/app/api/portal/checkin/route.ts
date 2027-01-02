import { NextResponse } from "next/server";
import { getStaff } from "@/lib/staffAuth";
import { checkIn } from "@/lib/portalService";
import { noStore, readJson, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return safe(async () => {
    const staff = await getStaff();
    if (!staff) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    if (staff.role === "admin") {
      return NextResponse.json(
        { error: "Platform admins cannot access cinema check-in." },
        { status: 403 }
      );
    }
    const { code, force, undo } = await readJson(req);
    if (typeof code !== "string" || code.length > 300) {
      return NextResponse.json({ result: "invalid" }, { headers: noStore });
    }
    return NextResponse.json(checkIn(staff, code, force === true, undo === true), {
      headers: noStore,
    });
  });
}
