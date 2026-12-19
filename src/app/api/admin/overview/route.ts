import { NextResponse } from "next/server";
import { getStaff } from "@/lib/staffAuth";
import { getAdminOverview } from "@/lib/portalService";
import { isPaystackMode } from "@/lib/paystack";
import { noStore, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return safe(async () => {
    const staff = await getStaff();
    if (!staff) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    if (staff.role !== "admin") {
      return NextResponse.json({ error: "Platform owner (admin) access required." }, { status: 403 });
    }
    const q = new URL(req.url).searchParams.get("q") ?? "";
    const data = getAdminOverview(staff, q);
    return NextResponse.json(
      { ...data, paymentMode: isPaystackMode() ? "paystack" : "demo" },
      { headers: noStore }
    );
  });
}
