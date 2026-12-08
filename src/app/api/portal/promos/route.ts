import { NextResponse } from "next/server";
import { getStaff } from "@/lib/staffAuth";
import { togglePromoStatus } from "@/lib/portalService";
import { noStore, readJson, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request) {
  return safe(async () => {
    const staff = await getStaff();
    if (!staff) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    const body = await readJson(req);
    if (typeof body.code !== "string") {
      return NextResponse.json({ error: "Promo code required." }, { status: 400 });
    }
    const r = togglePromoStatus(staff, body.code, body.active === true);
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
    return NextResponse.json({ ok: true }, { headers: noStore });
  });
}
