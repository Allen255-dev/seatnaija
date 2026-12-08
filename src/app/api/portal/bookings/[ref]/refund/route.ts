import { NextResponse } from "next/server";
import { getStaff } from "@/lib/staffAuth";
import { resolveRefund } from "@/lib/portalService";
import { noStore, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(_req: Request, ctx: { params: Promise<{ ref: string }> }) {
  return safe(async () => {
    const staff = await getStaff();
    if (!staff) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    const { ref } = await ctx.params;
    const r = resolveRefund(staff, ref);
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
    return NextResponse.json({ ok: true }, { headers: noStore });
  });
}
