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

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("localhost") || trimmed.startsWith("127.0.0.1")) {
    return `http://${trimmed}`;
  }
  return `https://${trimmed}`;
}

export function getRequestOrigin(req?: Request): string | undefined {
  if (!req) return undefined;
  const fwdHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = fwdHost || req.headers.get("host")?.trim();
  if (host && !host.startsWith("0.0.0.0")) {
    const fwdProto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
    const proto =
      fwdProto || (host.startsWith("localhost") || host.startsWith("127.0.0.1") ? "http" : "https");
    return `${proto}://${host}`;
  }
  try {
    const origin = new URL(req.url).origin;
    if (origin.includes("0.0.0.0")) return undefined;
    return origin;
  } catch {
    return undefined;
  }
}

function resolveBaseUrl(requestOrigin?: string): string {
  const configured = normalizeUrl(
    process.env.SITE_URL || process.env.NEXT_PUBLIC_APP_URL || process.env.RENDER_EXTERNAL_URL || ""
  );
  if (configured && !configured.includes("0.0.0.0")) return configured;
  if (requestOrigin) return normalizeUrl(requestOrigin);
  return "https://seatnaija.ng";
}

async function sendResendEmail(payload: {
  to: string[];
  subject: string;
  html: string;
}): Promise<{ sent: boolean; reason?: string; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return { sent: false, reason: "missing_api_key", error: "RESEND_API_KEY is not configured." };
  }
  const to = [...new Set(payload.to.map((e) => e.trim()).filter((e) => e.includes("@")))];
  if (to.length === 0) {
    return { sent: false, reason: "no_recipient", error: "No valid recipient email address." };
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
      console.error("Resend email failed:", res.status, "to:", to.join(", "), errText);
      let friendly = errText.slice(0, 200);
      try {
        const parsed = JSON.parse(errText) as { message?: string };
        if (parsed.message) friendly = parsed.message;
      } catch {}
      if (res.status === 403 && from.includes("onboarding@resend.dev")) {
        friendly = `${friendly} (Tip: verify your domain in Resend and set EMAIL_FROM to an address on that domain to email external recipients.)`;
      }
      return { sent: false, reason: `http_${res.status}`, error: friendly };
    }
    return { sent: true };
  } catch (err) {
    console.error("Resend network error:", err);
    return { sent: false, reason: "network", error: "Network error reaching Resend." };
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

  const baseUrl = (process.env.SITE_URL || process.env.NEXT_PUBLIC_APP_URL || "https://seatnaija.ng").replace(/\/$/, "");
  const ticketUrl = `${baseUrl}/t/${encodeURIComponent(params.ref)}`;
  const e = escapeHtml;

  return sendResendEmail({
    to: [params.to],
    subject: `Your SeatNaija Ticket: ${params.movieTitle} (${params.ref})`,
    html: `
      <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#0b0f17;color:#f8fafc;border-radius:16px;">
        <h2 style="margin:0 0 8px;color:#f5c451;">SeatNaija Ticket Confirmed</h2>
        <p style="margin:0 0 16px;color:#cbd5e1;">Hi ${e(params.name)}, your seats are confirmed.</p>
        <div style="background:#131a26;padding:16px;border-radius:12px;margin-bottom:16px;">
          <p style="margin:4px 0;"><strong>Movie:</strong> ${e(params.movieTitle)}</p>
          <p style="margin:4px 0;"><strong>Cinema:</strong> ${e(params.cinemaName)}</p>
          <p style="margin:4px 0;"><strong>When:</strong> ${e(params.dateLabel)} at ${e(params.time)}</p>
          <p style="margin:4px 0;"><strong>Seats:</strong> ${e(params.seats.join(", "))}</p>
          <p style="margin:4px 0;"><strong>Total Paid:</strong> ₦${params.total.toLocaleString("en-NG")}</p>
          <p style="margin:4px 0;"><strong>Reference:</strong> ${e(params.ref)}</p>
        </div>
        <a href="${e(ticketUrl)}" style="display:inline-block;background:#f5c451;color:#0b0f17;font-weight:700;padding:12px 20px;border-radius:10px;text-decoration:none;">
          Open QR Ticket
        </a>
      </div>
    `,
  });
}

export async function sendPartnerOnboardingEmail(
  app: PartnerApplicationEmail,
  options?: { baseUrl?: string }
) {
  const recipients = getAdminRecipients();
  const baseUrl = resolveBaseUrl(options?.baseUrl);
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

        <a href="${e(adminUrl)}" style="display:inline-block;background:#f5c451;color:#0b0f17;font-weight:700;padding:12px 20px;border-radius:10px;text-decoration:none;">
          Review &amp; Approve in Owner Console
        </a>
      </div>
    `,
  });

  // Always attempt confirmation receipt to the cinema applicant even if admin recipients are empty.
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
        <p style="margin:0 0 16px;color:#cbd5e1;">
          Our verification team is reviewing your CAC certificate, venue details, and signed agreement.
          You will receive an email with your Cinema Portal login details as soon as your cinema is approved.
        </p>
        <a href="${e(baseUrl)}" style="display:inline-block;background:#f5c451;color:#0b0f17;font-weight:700;padding:12px 20px;border-radius:10px;text-decoration:none;">
          Visit SeatNaija
        </a>
      </div>
    `,
  });

  return {
    adminSent: adminResult.sent,
    adminError: adminResult.error ?? null,
    cinemaSent: cinemaResult.sent,
    cinemaError: cinemaResult.error ?? null,
  };
}

export async function sendPartnerApprovedEmails(params: {
  leadId: number;
  businessName: string;
  cinemas: { id: string; name: string; city: string }[];
  accounts: { email: string; name: string; role: string; inviteToken: string }[];
  contactEmails: string[];
  baseUrl?: string;
}) {
  const baseUrl = resolveBaseUrl(params.baseUrl);
  const portalLoginUrl = `${baseUrl}/portal/login`;
  const adminUrl = `${baseUrl}/admin`;
  const e = escapeHtml;

  const cinemaListHtml = params.cinemas
    .map((c) => `<li><strong>${e(c.name)}</strong> (${e(c.city)}) — ID: <code>${e(c.id)}</code></li>`)
    .join("");

  const accountsWithUrls = params.accounts.map((a) => ({
    ...a,
    setupUrl: `${baseUrl}/portal/setup?token=${encodeURIComponent(a.inviteToken)}`,
  }));

  const primarySetupUrl =
    accountsWithUrls.find((a) => a.role === "Owner")?.setupUrl ||
    accountsWithUrls[0]?.setupUrl ||
    portalLoginUrl;

  const accountsHtml = accountsWithUrls
    .map(
      (a) =>
        `<li style="margin-bottom:8px;">
          <strong>${e(a.role)}</strong> (${e(a.name)}) — <code>${e(a.email)}</code><br/>
          <a href="${e(a.setupUrl)}" style="color:#25f08c;font-weight:600;text-decoration:underline;">
            Complete Signup &amp; Set Password →
          </a>
        </li>`
    )
    .join("");

  const cinemaRecipients = [
    ...params.contactEmails,
    ...params.accounts.map((a) => a.email),
  ];

  const cinemaResult = await sendResendEmail({
    to: cinemaRecipients,
    subject: `Approved! Complete your SeatNaija signup for ${params.businessName}`,
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#0b0f17;color:#f8fafc;border-radius:16px;">
        <h2 style="margin:0 0 8px;color:#25f08c;">Your Cinema Is Approved on SeatNaija!</h2>
        <p style="margin:0 0 16px;color:#cbd5e1;">
          <strong>${e(params.businessName)}</strong> has been verified and approved (Application #${params.leadId}).
          Click the link below to finish creating your account and set your password.
        </p>

        <div style="background:#131a26;padding:16px;border-radius:12px;margin-bottom:12px;">
          <h3 style="margin:0 0 8px;color:#f5c451;font-size:14px;">Activated Cinema(s)</h3>
          <ul style="margin:0;padding-left:18px;">${cinemaListHtml}</ul>
        </div>

        ${
          accountsWithUrls.length > 0
            ? `<div style="background:#131a26;padding:16px;border-radius:12px;margin-bottom:16px;">
                <h3 style="margin:0 0 8px;color:#f5c451;font-size:14px;">Complete Your Account Setup</h3>
                <ul style="margin:0;padding-left:18px;">${accountsHtml}</ul>
                <p style="margin:8px 0 0;font-size:12px;color:#94a3b8;">
                  Each signup link works once and expires in 7 days.
                </p>
              </div>`
            : ""
        }

        <a href="${e(primarySetupUrl)}" style="display:inline-block;background:#25f08c;color:#0b0f17;font-weight:700;padding:12px 20px;border-radius:10px;text-decoration:none;">
          Complete Account Signup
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
        <a href="${e(adminUrl)}" style="display:inline-block;background:#f5c451;color:#0b0f17;font-weight:700;padding:12px 20px;border-radius:10px;text-decoration:none;">
          Open Owner Console
        </a>
      </div>
    `,
  });

  return {
    cinemaSent: cinemaResult.sent,
    cinemaError: cinemaResult.error ?? null,
    adminSent: adminResult.sent,
    adminError: adminResult.error ?? null,
  };
}
