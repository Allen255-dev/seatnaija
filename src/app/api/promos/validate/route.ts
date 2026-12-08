import { NextResponse } from "next/server";
import { validatePromo } from "@/lib/bookingService";
import { noStore, readJson, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return safe(async () => {
    const { code, subtotal } = await readJson(req);
    const amount = Number(subtotal);
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: "Select seats first." }, { status: 400 });
    }
    const r = validatePromo(code, amount);
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
    return NextResponse.json(
      { code: r.code, description: r.description, discount: r.discount },
      { headers: noStore }
    );
  });
}
