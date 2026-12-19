import { NextResponse } from "next/server";
import { getStaff } from "@/lib/staffAuth";
import { canAccess, saveCinemaBankDetails } from "@/lib/portalService";
import { getCinema } from "@/lib/catalogService";
import { noStore, readJson, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return safe(async () => {
    const staff = await getStaff();
    if (!staff) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    if (staff.role !== "admin" && !staff.isOwner) {
      return NextResponse.json({ error: "Cinema admin access required." }, { status: 403 });
    }

    const body = await readJson(req);
    const cinemaId = typeof body.cinemaId === "string" ? body.cinemaId.trim() : staff.cinemaId ?? "";
    const bankCode = typeof body.bankCode === "string" ? body.bankCode.trim() : "";
    const bankName = typeof body.bankName === "string" ? body.bankName.trim().slice(0, 100) : "";
    const accountNumber =
      typeof body.accountNumber === "string" ? body.accountNumber.replace(/\D/g, "") : "";

    if (!cinemaId || !canAccess(staff, cinemaId)) {
      return NextResponse.json({ error: "Unauthorized for this cinema." }, { status: 403 });
    }
    const cinema = getCinema(cinemaId);
    if (!cinema) return NextResponse.json({ error: "Cinema not found." }, { status: 404 });
    if (!bankCode || !bankName) {
      return NextResponse.json({ error: "Select your Nigerian bank." }, { status: 400 });
    }
    if (!/^\d{10}$/.test(accountNumber)) {
      return NextResponse.json({ error: "Enter a valid 10-digit NUBAN bank account number." }, { status: 400 });
    }

    const key = process.env.PAYSTACK_SECRET_KEY ?? "";
    const livePaystack = process.env.PAYMENT_MODE === "paystack" && key.startsWith("sk_");

    if (!livePaystack) {
      const subaccountCode = `ACCT_DEMO_${cinemaId.toUpperCase().slice(0, 10)}`;
      const accountName = cinema.name.toUpperCase();
      saveCinemaBankDetails(staff, cinemaId, {
        subaccountCode,
        bankName,
        bankCode,
        accountNumber,
        accountName,
      });
      return NextResponse.json(
        {
          mode: "demo",
          subaccountCode,
          bankName,
          accountNumberMasked: `******${accountNumber.slice(-4)}`,
          accountName,
        },
        { headers: noStore }
      );
    }

    // 1. Resolve account name with Paystack to prevent typos
    let accountName = cinema.name;
    const resolveRes = await fetch(
      `https://api.paystack.co/bank/resolve?account_number=${encodeURIComponent(
        accountNumber
      )}&bank_code=${encodeURIComponent(bankCode)}`,
      {
        headers: { Authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(15000),
      }
    );
    const resolveJson = (await resolveRes.json().catch(() => null)) as {
      status?: boolean;
      message?: string;
      data?: { account_name?: string };
    } | null;
    if (!resolveRes.ok || !resolveJson?.status || !resolveJson.data?.account_name) {
      return NextResponse.json(
        {
          error:
            resolveJson?.message ??
            "Could not verify that bank account number. Check the bank and 10-digit account number.",
        },
        { status: 400 }
      );
    }
    accountName = resolveJson.data.account_name;

    // 2. Create Paystack Subaccount under your SeatNaija Paystack merchant account
    const subRes = await fetch("https://api.paystack.co/subaccount", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        business_name: cinema.name,
        settlement_bank: bankCode,
        account_number: accountNumber,
        percentage_charge: 0,
        primary_contact_email: staff.email,
        primary_contact_name: staff.name,
        description: `SeatNaija automatic payout split for ${cinema.name}`,
      }),
      signal: AbortSignal.timeout(15000),
    });
    const subJson = (await subRes.json().catch(() => null)) as {
      status?: boolean;
      message?: string;
      data?: { subaccount_code?: string };
    } | null;
    if (!subRes.ok || !subJson?.status || !subJson.data?.subaccount_code) {
      return NextResponse.json(
        { error: subJson?.message ?? "Could not create Paystack split subaccount." },
        { status: 502 }
      );
    }

    const subaccountCode = subJson.data.subaccount_code;
    saveCinemaBankDetails(staff, cinemaId, {
      subaccountCode,
      bankName,
      bankCode,
      accountNumber,
      accountName,
    });

    return NextResponse.json(
      {
        mode: "paystack",
        subaccountCode,
        bankName,
        accountNumberMasked: `******${accountNumber.slice(-4)}`,
        accountName,
      },
      { headers: noStore }
    );
  });
}
