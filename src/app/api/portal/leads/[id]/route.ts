import { NextResponse } from "next/server";
import { getStaff } from "@/lib/staffAuth";
import { updateLeadStatus } from "@/lib/portalService";
import { noStore, readJson, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return safe(async () => {
    const staff = await getStaff();
    if (!staff) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    const { id } = await ctx.params;
    const body = await readJson(req);
    const r = updateLeadStatus(staff, Number(id), body.status, body.notes);
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
    return NextResponse.json({ ok: true }, { headers: noStore });
  });
}
