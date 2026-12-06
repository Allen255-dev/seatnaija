import { NextResponse } from "next/server";
import { isValidSessionId } from "@/lib/bookingService";
import { initializePayment, isPaystackMode } from "@/lib/paystack";
import { readJson, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return safe(async () => {
    const { ref, sessionId } = await readJson(req);
    if (
      typeof ref !== "string" ||
      !/^SN-[A-Z0-9]{6,20}$/.test(ref) ||
      !isValidSessionId(sessionId)
    ) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }
    if (!isPaystackMode()) return NextResponse.json({ mode: "demo" });

    const r = await initializePayment(ref, sessionId);
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
    if ("alreadyPaid" in r) return NextResponse.json({ mode: "paystack", alreadyPaid: true });
    return NextResponse.json({
      mode: "paystack",
      authorizationUrl: r.authorizationUrl,
      reference: r.reference,
    });
  });
}
