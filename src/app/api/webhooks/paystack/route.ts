import { handleWebhook } from "@/lib/paystack";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const raw = await req.text();
    const r = await handleWebhook(raw, req.headers.get("x-paystack-signature"));
    return new Response(null, { status: r.status });
  } catch (e) {
    console.error("Webhook error:", e);
    return new Response(null, { status: 500 });
  }
}
