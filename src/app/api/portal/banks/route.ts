import { NextResponse } from "next/server";
import { getStaff } from "@/lib/staffAuth";
import { noStore, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

const FALLBACK_BANKS = [
  { name: "Access Bank", code: "044" },
  { name: "First Bank of Nigeria", code: "011" },
  { name: "Guaranty Trust Bank", code: "058" },
  { name: "Kuda Bank", code: "50211" },
  { name: "Moniepoint MFB", code: "50515" },
  { name: "OPay Digital Services", code: "999992" },
  { name: "PalmPay", code: "999991" },
  { name: "Stanbic IBTC Bank", code: "221" },
  { name: "United Bank For Africa", code: "033" },
  { name: "Wema Bank", code: "035" },
  { name: "Zenith Bank", code: "057" },
];

export async function GET() {
  return safe(async () => {
    const staff = await getStaff();
    if (!staff) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

    const key = process.env.PAYSTACK_SECRET_KEY ?? "";
    if (!key.startsWith("sk_")) {
      return NextResponse.json({ banks: FALLBACK_BANKS }, { headers: noStore });
    }

    try {
      const res = await fetch("https://api.paystack.co/bank?country=nigeria&perPage=100", {
        headers: { Authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(10000),
      });
      const json = (await res.json()) as {
        status?: boolean;
        data?: { name: string; code: string; active?: boolean }[];
      };
      if (res.ok && json.status && Array.isArray(json.data) && json.data.length > 0) {
        const banks = json.data
          .filter((b) => b.active !== false)
          .map((b) => ({ name: b.name, code: b.code }))
          .sort((a, b) => a.name.localeCompare(b.name));
        return NextResponse.json({ banks }, { headers: noStore });
      }
    } catch {}

    return NextResponse.json({ banks: FALLBACK_BANKS }, { headers: noStore });
  });
}
