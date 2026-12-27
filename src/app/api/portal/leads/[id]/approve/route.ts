import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getRequestOrigin, sendPartnerApprovedEmails } from "@/lib/email";
import { getStaff } from "@/lib/staffAuth";
import { approveAndOnboardLead } from "@/lib/portalService";
import { noStore, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return safe(async () => {
    const staff = await getStaff();
    if (!staff) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    const { id } = await ctx.params;
    const leadId = Number(id);
    const r = approveAndOnboardLead(staff, leadId);
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });

    const lead = getDb()
      .prepare(
        "SELECT registered_business_name, cinema, email, business_email, owner_email FROM cinema_leads WHERE id = ?"
      )
      .get(leadId);

    const businessName = String(lead?.registered_business_name || lead?.cinema || "Partner Cinema");
    const contactEmails = [lead?.email, lead?.business_email, lead?.owner_email]
      .map((v) => (typeof v === "string" ? v.trim() : ""))
      .filter(Boolean);

    const emailStatus = await sendPartnerApprovedEmails({
      leadId,
      businessName,
      cinemas: r.cinemas,
      accounts: r.accounts,
      contactEmails,
      baseUrl: getRequestOrigin(req),
    });

    return NextResponse.json({ ...r, emailStatus }, { headers: noStore });
  });
}
