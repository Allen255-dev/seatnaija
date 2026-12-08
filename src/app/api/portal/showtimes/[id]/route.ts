import { NextResponse } from "next/server";
import { getStaff } from "@/lib/staffAuth";
import { deletePortalShowtime, updatePortalShowtime } from "@/lib/portalService";
import { noStore, readJson, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return safe(async () => {
    const staff = await getStaff();
    if (!staff) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    const { id } = await ctx.params;
    const body = await readJson(req);
    const r = updatePortalShowtime(staff, id, body);
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
    return NextResponse.json({ showtime: r.showtime }, { headers: noStore });
  });
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return safe(async () => {
    const staff = await getStaff();
    if (!staff) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    const { id } = await ctx.params;
    const r = deletePortalShowtime(staff, id);
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
    return NextResponse.json({ deleted: true }, { headers: noStore });
  });
}
