import type { PartnerApplicationEmail } from "@/types";
import { getDb } from "./db";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function sendResendEmail(payload: {
  to: string[];
  subject: string;
  html: string;
}): Promise<{ sent: boolean; reason?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return { sent: false, reason: "missing_api_key" };
  }
  const to = [...new Set(payload.to.map((e) => e.trim()).filter((e) => e.includes("@")))];
  if (to.length === 0) {
    return { sent: false, reason: "no_recipient" };
  }
  const from = process.env.EMAIL_FROM || "SeatNaija <onboarding@resend.dev>";

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to,
        subject: payload.subject,
        html: payload.html,
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error("Resend email failed:", res.status, errText);
      return { sent: false, reason: `http_${res.status}` };
    }
    return { sent: true };
  } catch (err) {
    console.error("Resend network error:", err);
    return { sent: false, reason: "network" };
  }
}

function getAdminRecipients(): string[] {
  const envRecipient = (process.env.PARTNER_NOTIFY_EMAIL || process.env.ADMIN_EMAIL || "").trim();
  if (envRecipient) {
    return envRecipient
      .split(",")
      .map((s) => s.trim())
      .filter((e) => e.includes("@"));
  }
  const adminRows = getDb()
    .prepare("SELECT email FROM staff WHERE role = 'admin'")
    .all() as { email?: unknown }[];
  return adminRows
    .map((r) => String(r.email ?? "").trim())
    .filter((email) => email.includes("@") && !email.endsWith(".local"));
}

export async function sendTicketEmail(params: {
  to: string;
  name: string;
  ref: string;
  movieTitle: string;
  cinemaName: string;
  dateLabel: string;
  time: string;
  seats: string[];
  total: number;
}) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || !params.to || params.to === "boxoffice@seatnaija.ng") {
    return { sent: false as const, reason: "skipped" as const };
  }

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://seatnaija.ng";
  const ticketUrl = `${baseUrl}/t/${encodeURIComponent(params.ref)}`;
  const from = process.env.EMAIL_FROM || "SeatNaija <tickets@seatnaija.ng>";

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: `Your SeatNaija Ticket: ${params.movieTitle} (${params.ref})`,
        html: `
          <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#0b0f17;color:#f8fafc;border-radius:16px;">
            <h2 style="margin:0 0 8px;color:#f5c451;">SeatNaija Ticket Confirmed</h2>
            <p style="margin:0 0 16px;color:#cbd5e1;">Hi ${params.name}, your seats are confirmed.</p>
            <div style="background:#131a26;padding:16px;border-radius:12px;margin-bottom:16px;">
              <p style="margin:4px 0;"><strong>Movie:</strong> ${params.movieTitle}</p>
              <p style="margin:4px 0;"><strong>Cinema:</strong> ${params.cinemaName}</p>
              <p style="margin:4px 0;"><strong>When:</strong> ${params.dateLabel} at ${params.time}</p>
              <p style="margin:4px 0;"><strong>Seats:</strong> ${params.seats.join(", ")}</p>
              <p style="margin:4px 0;"><strong>Total Paid:</strong> ₦${params.total.toLocaleString("en-NG")}</p>
              <p style="margin:4px 0;"><strong>Reference:</strong> ${params.ref}</p>
            </div>
            <a href="${ticketUrl}" style="display:inline-block;background:#f5c451;color:#0b0f17;font-weight:700;padding:12px 20px;border-radius:10px;text-decoration:none;">
              Open QR Ticket
            </a>
          </div>
        `,
      }),
    });
    return { sent: res.ok };
  } catch {
    return { sent: false as const, reason: "network" as const };
  }
}

export async function sendPartnerOnboardingEmail(app: PartnerApplicationEmail) {
  const recipients = getAdminRecipients();
  if (recipients.length === 0) {
    return { sent: false as const, reason: "no_recipient" as const };
  }

  const baseUrl = (process.env.SITE_URL || process.env.NEXT_PUBLIC_APP_URL || "https://seatnaija.ng").replace(/\/$/, "");
  const adminUrl = `${baseUrl}/admin`;
  const e = escapeHtml;

  const branchesHtml = app.branches
    .map(
      (b, idx) =>
        `<li><strong>Branch ${idx + 1}: ${e(b.name)}</strong> — ${e(b.address)}, ${e(b.area)}, ${e(b.city)}${
          b.mapsUrl ? ` (<a href="${e(b.mapsUrl)}" style="color:#f5c451;">Map/Site</a>)` : ""
        }</li>`
    )
    .join("");

  const hallsHtml = app.halls
    .map(
      (h) =>
        `<tr>
          <td style="padding:6px;border-bottom:1px solid #233044;">${e(h.branchName || "-")}</td>
          <td style="padding:6px;border-bottom:1px solid #233044;">${e(h.name)}</td>
          <td style="padding:6px;border-bottom:1px solid #233044;">${h.totalSeats}</td>
          <td style="padding:6px;border-bottom:1px solid #233044;">${e(h.rows)} (${h.seatsPerRow}/row)</td>
          <td style="padding:6px;border-bottom:1px solid #233044;">VIP: ${e(h.vipRows || "None")}</td>
          <td style="padding:6px;border-bottom:1px solid #233044;">${e(h.aisles || "None")}</td>
        </tr>`
    )
    .join("");

  const scannersHtml = app.scanners
    .map((s) => `<li>${e(s.name)} — ${e(s.email)} · ${e(s.phone)}</li>`)
    .join("");

  const adminResult = await sendResendEmail({
    to: recipients,
    subject: `New Cinema Partner Application: ${app.registeredBusinessName} (#${app.leadId})`,
    html: `
      <div style="font-family:sans-serif;max-width:680px;margin:0 auto;padding:24px;background:#0b0f17;color:#f8fafc;border-radius:16px;">
        <h2 style="margin:0 0 8px;color:#f5c451;">New Cinema Partnership Application (#${app.leadId})</h2>
        <p style="margin:0 0 16px;color:#cbd5e1;">Submitted for your verification.</p>

        <div style="background:#131a26;padding:16px;border-radius:12px;margin-bottom:12px;">
          <h3 style="margin:0 0 8px;color:#f5c451;font-size:14px;">Business &amp; CAC</h3>
          <p style="margin:4px 0;"><strong>Registered Business Name:</strong> ${e(app.registeredBusinessName)}</p>
          <p style="margin:4px 0;"><strong>CAC Number:</strong> ${e(app.cacNumber)}</p>
          <p style="margin:4px 0;"><strong>Business Phone / Email:</strong> ${e(app.businessPhone)} · ${e(app.businessEmail)}</p>
          <p style="margin:4px 0;"><strong>CAC Certificate:</strong> ${e(app.cacCertificateName)}</p>
          <p style="margin:4px 0;"><strong>Signed Agreement:</strong> ${e(app.signedAgreementName)}</p>
        </div>

        <div style="background:#131a26;padding:16px;border-radius:12px;margin-bottom:12px;">
          <h3 style="margin:0 0 8px;color:#f5c451;font-size:14px;">Key People</h3>
          <p style="margin:4px 0;"><strong>Owner / Director:</strong> ${e(app.ownerName)} · ${e(app.ownerPhone)} · ${e(app.ownerEmail)}</p>
          <p style="margin:4px 0;"><strong>Main Contact:</strong> ${e(app.contactName)} · ${e(app.contactPhone)} · ${e(app.contactEmail)}</p>
          <p style="margin:4px 0;"><strong>Agreement Signatory:</strong> ${e(app.signatoryName)} (${e(app.signatoryRole)}) · ${e(app.signatoryPhone)} · ${e(app.signatoryEmail)}</p>
        </div>

        <div style="background:#131a26;padding:16px;border-radius:12px;margin-bottom:12px;">
          <h3 style="margin:0 0 8px;color:#f5c451;font-size:14px;">Settlement Bank Account</h3>
          <p style="margin:4px 0;"><strong>Bank:</strong> ${e(app.bankName)}</p>
          <p style="margin:4px 0;"><strong>Account Number:</strong> ${e(app.accountNumber)}</p>
          <p style="margin:4px 0;"><strong>Account Name:</strong> ${e(app.accountName)}</p>
        </div>

        <div style="background:#131a26;padding:16px;border-radius:12px;margin-bottom:12px;">
          <h3 style="margin:0 0 8px;color:#f5c451;font-size:14px;">Cinema Branches (${app.branches.length})</h3>
          <ul style="margin:0;padding-left:18px;">${branchesHtml}</ul>
        </div>

        <div style="background:#131a26;padding:16px;border-radius:12px;margin-bottom:12px;">
          <h3 style="margin:0 0 8px;color:#f5c451;font-size:14px;">Halls (${app.halls.length})</h3>
          <table style="width:100%;border-collapse:collapse;font-size:12px;text-align:left;">
            <thead>
              <tr style="color:#94a3b8;">
                <th style="padding:6px;border-bottom:1px solid #233044;">Branch</th>
                <th style="padding:6px;border-bottom:1px solid #233044;">Hall</th>
                <th style="padding:6px;border-bottom:1px solid #233044;">Seats</th>
                <th style="padding:6px;border-bottom:1px solid #233044;">Layout</th>
                <th style="padding:6px;border-bottom:1px solid #233044;">VIP</th>
                <th style="padding:6px;border-bottom:1px solid #233044;">Aisles</th>
              </tr>
            </thead>
            <tbody>${hallsHtml}</tbody>
          </table>
        </div>

        <div style="background:#131a26;padding:16px;border-radius:12px;margin-bottom:16px;">
          <h3 style="margin:0 0 8px;color:#f5c451;font-size:14px;">Operations &amp; Scanning Staff</h3>
          <p style="margin:4px 0;"><strong>Ticket Prices:</strong> ${e(app.ticketPrices)}</p>
          <p style="margin:4px 0;"><strong>Usual Showtimes:</strong> ${e(app.usualShowtimes)}</p>
          <p style="margin:4px 0;"><strong>Online Seat Allocation:</strong> ${e(app.onlineSeatsAllocation)}</p>
          <p style="margin:8px 0 4px;"><strong>Scanning Staff:</strong></p>
          <ul style="margin:0;padding-left:18px;">${scannersHtml}</ul>
        </div>

        <a href="${adminUrl}" style="display:inline-block;background:#f5c451;color:#0b0f17;font-weight:700;padding:12px 20px;border-radius:10px;text-decoration:none;">
          Review &amp; Approve in Owner Console
        </a>
      </div>
    `,
  });

  // Also send confirmation receipt to the cinema applicant
  const cinemaResult = await sendResendEmail({
    to: [app.contactEmail, app.businessEmail, app.ownerEmail],
    subject: `SeatNaija Application Received: ${app.registeredBusinessName} (#${app.leadId})`,
    html: `
      <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#0b0f17;color:#f8fafc;border-radius:16px;">
        <h2 style="margin:0 0 8px;color:#f5c451;">Partnership Application Received</h2>
        <p style="margin:0 0 12px;color:#cbd5e1;">
          Hi ${e(app.contactName)}, we have received the SeatNaija cinema onboarding package for
          <strong>${e(app.registeredBusinessName)}</strong> (Reference <strong>#${app.leadId}</strong>).
        </p>
        <div style="background:#131a26;padding:16px;border-radius:12px;margin-bottom:16px;">
          <p style="margin:4px 0;"><strong>CAC Number:</strong> ${e(app.cacNumber)}</p>
          <p style="margin:4px 0;"><strong>Branches Submitted:</strong> ${app.branches.length}</p>
          <p style="margin:4px 0;"><strong>Halls Submitted:</strong> ${app.halls.length}</p>
        </div>
        <p style="margin:0;color:#cbd5e1;">
          Our verification team is reviewing your CAC certificate, venue details, and signed agreement.
          You will receive an email with your Cinema Portal login details as soon as your cinema is approved.
        </p>
      </div>
    `,
  });

  return { adminSent: adminResult.sent, cinemaSent: cinemaResult.sent };
}

export async function sendPartnerApprovedEmails(params: {
  leadId: number;
  businessName: string;
  cinemas: { id: string; name: string; city: string }[];
  accounts: { email: string; name: string; role: string; tempPassword: string }[];
  contactEmails: string[];
}) {
  const baseUrl = (process.env.SITE_URL || process.env.NEXT_PUBLIC_APP_URL || "https://seatnaija.ng").replace(/\/$/, "");
  const portalLoginUrl = `${baseUrl}/portal/login`;
  const adminUrl = `${baseUrl}/admin`;
  const e = escapeHtml;

  const cinemaListHtml = params.cinemas
    .map((c) => `<li><strong>${e(c.name)}</strong> (${e(c.city)}) — ID: <code>${e(c.id)}</code></li>`)
    .join("");

  const accountsHtml = params.accounts
    .map(
      (a) =>
        `<li><strong>${e(a.role)}</strong> (${e(a.name)}): Email <code>${e(a.email)}</code> · Temporary Password: <code>${e(a.tempPassword)}</code></li>`
    )
    .join("");

  const cinemaRecipients = [
    ...params.contactEmails,
    ...params.accounts.map((a) => a.email),
  ];

  const cinemaResult = await sendResendEmail({
    to: cinemaRecipients,
    subject: `Approved! ${params.businessName} is now live on SeatNaija`,
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#0b0f17;color:#f8fafc;border-radius:16px;">
        <h2 style="margin:0 0 8px;color:#25f08c;">Your Cinema Is Approved on SeatNaija!</h2>
        <p style="margin:0 0 16px;color:#cbd5e1;">
          <strong>${e(params.businessName)}</strong> has been verified and onboarded (Application #${params.leadId}).
        </p>

        <div style="background:#131a26;padding:16px;border-radius:12px;margin-bottom:12px;">
          <h3 style="margin:0 0 8px;color:#f5c451;font-size:14px;">Activated Cinema(s)</h3>
          <ul style="margin:0;padding-left:18px;">${cinemaListHtml}</ul>
        </div>

        ${
          params.accounts.length > 0
            ? `<div style="background:#131a26;padding:16px;border-radius:12px;margin-bottom:16px;">
                <h3 style="margin:0 0 8px;color:#f5c451;font-size:14px;">Your Cinema Portal Login Credentials</h3>
                <ul style="margin:0;padding-left:18px;">${accountsHtml}</ul>
              </div>`
            : ""
        }

        <a href="${portalLoginUrl}" style="display:inline-block;background:#25f08c;color:#0b0f17;font-weight:700;padding:12px 20px;border-radius:10px;text-decoration:none;">
          Sign in to Cinema Portal
        </a>
      </div>
    `,
  });

  const adminRecipients = getAdminRecipients();
  const adminResult = await sendResendEmail({
    to: adminRecipients,
    subject: `Approved & Onboarded: ${params.businessName} (#${params.leadId})`,
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#0b0f17;color:#f8fafc;border-radius:16px;">
        <h2 style="margin:0 0 8px;color:#f5c451;">Cinema Approved &amp; Onboarded (#${params.leadId})</h2>
        <p style="margin:0 0 12px;color:#cbd5e1;">
          <strong>${e(params.businessName)}</strong> is now active on SeatNaija.
        </p>
        <ul style="margin:0 0 16px;padding-left:18px;">${cinemaListHtml}</ul>
        <a href="${adminUrl}" style="display:inline-block;background:#f5c451;color:#0b0f17;font-weight:700;padding:12px 20px;border-radius:10px;text-decoration:none;">
          Open Owner Console
        </a>
      </div>
    `,
  });

  return { cinemaSent: cinemaResult.sent, adminSent: adminResult.sent };
}
