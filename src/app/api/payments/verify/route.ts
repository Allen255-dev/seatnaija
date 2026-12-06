import { NextResponse } from "next/server";
import { confirmReference, isPaystackMode, isValidReference } from "@/lib/paystack";
import { readJson, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return safe(async () => {
    const { reference } = await readJson(req);
    if (!isValidReference(reference) || !isPaystackMode()) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }
    const r = await confirmReference(reference);
    if (!r.ok) {
      return NextResponse.json(
        { error: r.error, pending: !!r.pending },
        { status: r.pending ? 202 : r.status }
      );
    }
    return NextResponse.json({ ref: r.ref });
  });
}
