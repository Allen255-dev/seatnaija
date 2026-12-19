import { createHmac, timingSafeEqual } from "node:crypto";
import { getDb } from "./db";
import { markPaid } from "./bookingService";
import { sendTicketEmail } from "./email";

export const isPaystackMode = () =>
  process.env.PAYMENT_MODE === "paystack" &&
  (process.env.PAYSTACK_SECRET_KEY ?? "").startsWith("sk_");

export const siteUrl = () =>
  (process.env.SITE_URL || "http://localhost:3000").replace(/\/+$/, "");

type PFail = {
  ok: false;
  status: number;
  error: string;
  pending?: boolean;
  conflicts?: string[];
};
const fail = (status: number, error: string, extra: Partial<PFail> = {}): PFail => ({
  ok: false,
  status,
  error,
  ...extra,
});

const REF_RE = /^SN-[A-Z0-9]{6,20}(\.[a-z0-9]{1,12})?$/;
export const isValidReference = (r: unknown): r is string =>
  typeof r === "string" && REF_RE.test(r);
export const bookingRefOf = (reference: string) => reference.split(".")[0];

async function paystack<T>(path: string, init?: { method?: string; body?: unknown }) {
  const key = process.env.PAYSTACK_SECRET_KEY ?? "";
  if (!key.startsWith("sk_")) {
    throw new Error("PAYSTACK_SECRET_KEY is missing in .env.local");
  }
  const res = await fetch("https://api.paystack.co" + path, {
    method: init?.method ?? "GET",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: init?.body ? JSON.stringify(init.body) : undefined,
    signal: AbortSignal.timeout(20000),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => null)) as {
    status: boolean;
    message: string;
    data: T;
  } | null;
  if (!json) throw new Error(`Paystack sent an unreadable reply (HTTP ${res.status})`);
  return { ok: res.ok && json.status, message: json.message, data: json.data };
}

// ---------- Step 1: start a payment ----------
export async function initializePayment(
  ref: string,
  sessionId: string
): Promise<
  | { ok: true; alreadyPaid: true }
  | { ok: true; authorizationUrl: string; reference: string }
  | PFail
> {
  const db = getDb();
  const b = db.prepare("SELECT * FROM bookings WHERE ref = ?").get(ref);
  if (!b || String(b.session_id) !== sessionId) return fail(404, "Booking not found.");
  if (String(b.status) === "paid") return { ok: true, alreadyPaid: true };
  if (String(b.status) !== "pending") {
    return fail(409, "This booking can no longer be paid. Please start again.");
  }

  const showtimeId = String(b.showtime_id);
  const seats = JSON.parse(String(b.seats)) as string[];
  const now = Date.now();

  const held = db
    .prepare(
      "SELECT COUNT(*) AS n FROM holds WHERE showtime_id = ? AND session_id = ? AND expires_at > ?"
    )
    .get(showtimeId, sessionId, now);
  if (Number(held?.n ?? 0) !== seats.length) {
    return fail(409, "Your seat hold expired. Please choose your seats again.");
  }

  // Give the buyer 20 minutes to finish paying on Paystack.
  db.prepare(
    "UPDATE holds SET expires_at = ? WHERE showtime_id = ? AND session_id = ?"
  ).run(now + 20 * 60 * 1000, showtimeId, sessionId);

  const cinemaRow = db
    .prepare(
      `SELECT c.paystack_subaccount
       FROM showtimes s JOIN cinemas c ON c.id = s.cinema_id
       WHERE s.id = ?`
    )
    .get(showtimeId);
  const rawSub = cinemaRow?.paystack_subaccount ? String(cinemaRow.paystack_subaccount) : "";
  const subaccount = rawSub && !rawSub.startsWith("ACCT_DEMO_") ? rawSub : undefined;
  const splitChargeKobo = Math.min(Number(b.total), Math.max(0, Number(b.fee))) * 100;

  const reference = `${ref}.${now.toString(36)}`;
  const r = await paystack<{ authorization_url: string }>("/transaction/initialize", {
    method: "POST",
    body: {
      email: String(b.email),
      amount: Number(b.total) * 100, // Paystack wants kobo
      currency: "NGN",
      reference,
      callback_url: `${siteUrl()}/payment/callback`,
      metadata: { booking_ref: ref, customer_name: String(b.name) },
      ...(subaccount
        ? {
            subaccount,
            transaction_charge: splitChargeKobo,
            bearer: "account",
          }
        : {}),
    },
  });
  if (!r.ok || !r.data?.authorization_url) {
    console.error("Paystack initialize failed:", r.message);
    return fail(502, "Could not start the payment. Please try again.");
  }
  return { ok: true, authorizationUrl: r.data.authorization_url, reference };
}

// ---------- Step 2: confirm a payment (used by callback AND webhook) ----------
export async function confirmReference(
  reference: string
): Promise<{ ok: true; ref: string } | PFail> {
  const ref = bookingRefOf(reference);
  const db = getDb();
  const b = db.prepare("SELECT * FROM bookings WHERE ref = ?").get(ref);
  if (!b) return fail(404, "Booking not found.");
  if (String(b.status) === "paid") return { ok: true, ref };

  const v = await paystack<{
    status: string;
    amount: number;
    currency: string;
    reference: string;
    channel?: string;
  }>(`/transaction/verify/${encodeURIComponent(reference)}`);

  if (!v.ok || !v.data) {
    return fail(502, "We could not confirm your payment yet.", { pending: true });
  }

  const s = v.data.status;
  if (s !== "success") {
    if (s === "failed" || s === "abandoned" || s === "reversed") {
      return fail(402, "The payment was not completed. You have not been charged.");
    }
    return fail(202, "Waiting for your bank to confirm the payment.", { pending: true });
  }

  if (
    v.data.reference !== reference ||
    v.data.currency !== "NGN" ||
    Number(v.data.amount) !== Number(b.total) * 100
  ) {
    console.error("Paystack amount mismatch for", reference, v.data);
    return fail(
      409,
      `The payment did not match this booking. Contact support with reference ${ref}.`
    );
  }

  const r = markPaid(ref, {
    provider: "paystack",
    providerRef: reference,
    paymentMethod: v.data.channel || "paystack",
  });
  if (r.ok) {
    void sendTicketEmail({
      to: r.ticket.email,
      name: r.ticket.name,
      ref: r.ticket.ref,
      movieTitle: r.ticket.movieTitle,
      cinemaName: r.ticket.cinemaName,
      dateLabel: r.ticket.dateLabel,
      time: r.ticket.time,
      seats: r.ticket.seats,
      total: r.ticket.total,
    });
    return { ok: true, ref };
  }

  if (r.conflicts && r.conflicts.length > 0) {
    // Money was taken but the seats are gone: flag it so we can refund.
    db.prepare("UPDATE bookings SET status = 'refund_due' WHERE ref = ?").run(ref);
    db.prepare(
      "INSERT INTO payments (booking_ref, provider, provider_ref, amount, status, created_at) VALUES (?, 'paystack', ?, ?, 'needs_refund', ?)"
    ).run(ref, reference, Number(b.total), Date.now());
    return fail(
      409,
      `Sorry, those seats were taken before your payment finished. You will be refunded in full. Reference: ${ref}`,
      { conflicts: r.conflicts }
    );
  }
  return fail(r.status, r.error);
}

// ---------- Webhook ----------
export async function handleWebhook(
  raw: string,
  signature: string | null
): Promise<{ status: number }> {
  const key = process.env.PAYSTACK_SECRET_KEY ?? "";
  if (!key.startsWith("sk_")) return { status: 500 };

  const expected = Buffer.from(createHmac("sha512", key).update(raw).digest("hex"));
  const given = Buffer.from(signature ?? "");
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
    return { status: 401 };
  }

  let event: { event?: string; data?: { reference?: string } };
  try {
    event = JSON.parse(raw);
  } catch {
    return { status: 400 };
  }

  const reference = event.data?.reference;
  if (event.event === "charge.success" && isValidReference(reference)) {
    const r = await confirmReference(reference);
    if (!r.ok && r.pending) return { status: 500 }; // ask Paystack to retry later
  }
  return { status: 200 };
}
