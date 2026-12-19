import { NextResponse } from "next/server";
import { MIN_MONTHLY_SUBSCRIPTION } from "@/lib/pricing";
import { getStaff } from "@/lib/staffAuth";
import { noStore, readJson, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return safe(async () => {
    const staff = await getStaff();
    if (!staff) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

    const { email } = await readJson(req);
    const contactEmail = typeof email === "string" && email.includes("@") ? email : staff.email;
    const reference = `SUB-${staff.cinemaId ?? "ADMIN"}-${Date.now()}`;
    const secret = process.env.PAYSTACK_SECRET_KEY;

    if (process.env.PAYMENT_MODE !== "paystack" || !secret) {
      return NextResponse.json(
        {
          mode: "demo",
          reference,
          amount: MIN_MONTHLY_SUBSCRIPTION,
          status: "active",
        },
        { headers: noStore }
      );
    }

    const baseUrl = new URL(req.url).origin;
    const res = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: contactEmail,
        amount: MIN_MONTHLY_SUBSCRIPTION * 100,
        reference,
        callback_url: `${baseUrl}/portal`,
        metadata: {
          type: "cinema_subscription",
          cinemaId: staff.cinemaId ?? "admin",
          monthlyAmount: MIN_MONTHLY_SUBSCRIPTION,
        },
      }),
    });

    const data = await res.json();
    if (!res.ok || !data?.status || !data?.data?.authorization_url) {
      return NextResponse.json(
        { error: data?.message ?? "Could not start subscription payment." },
        { status: 502 }
      );
    }

    return NextResponse.json(
      {
        mode: "paystack",
        reference,
        amount: MIN_MONTHLY_SUBSCRIPTION,
        authorizationUrl: data.data.authorization_url,
      },
      { headers: noStore }
    );
  });
}
