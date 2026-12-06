import { NextResponse } from "next/server";
import { isPaystackMode } from "@/lib/paystack";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ mode: isPaystackMode() ? "paystack" : "demo" });
}
