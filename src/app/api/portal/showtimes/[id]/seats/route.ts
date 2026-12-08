import { NextResponse } from "next/server";
import { getStaff } from "@/lib/staffAuth";
import { toggleShowtimeSeatBlock } from "@/lib/portalService";
import { noStore, readJson, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return safe(async () => {
    const staff = await getStaff();
    if (!staff) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    const { id } = await ctx.params;
    const body = await readJson(req);
    const r = toggleShowtimeSeatBlock(
      staff,
      id,
      body.seat,
      body.blocked === true,
      typeof body.reason === "string" ? body.reason : "box_office"
    );
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
    return NextResponse.json({ ok: true }, { headers: noStore });
  });
}
