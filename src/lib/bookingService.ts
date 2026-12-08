import { randomBytes } from "node:crypto";
import { getDb, tx, type Row } from "./db";
import { getCinema, getMovie, getShowtime } from "./api";
import { HALL_CAPACITY, MAX_SEATS, ROWS, SEATS_PER_ROW, sortSeats } from "./seats";
import { HOLD_MS, priceSeats } from "./pricing";
import { formatIsoDate, lagosIsoDate } from "@/utils/dates";

export type Fail = { ok: false; status: number; error: string; conflicts?: string[] };
const fail = (status: number, error: string, conflicts?: string[]): Fail => ({
  ok: false,
  status,
  error,
  conflicts,
});

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function newRef(): string {
  const bytes = randomBytes(10);
  let s = "";
  for (const b of bytes) s += ALPHABET[b & 31];
  return "SN-" + s;
}

function text(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

export function isValidSessionId(s: unknown): s is string {
  return typeof s === "string" && /^[A-Za-z0-9-]{8,64}$/.test(s);
}

export function isValidSeat(id: unknown): id is string {
  if (typeof id !== "string" || id.length < 2) return false;
  const n = Number(id.slice(1));
  return (
    ROWS.includes(id.charAt(0)) &&
    Number.isInteger(n) &&
    n >= 1 &&
    n <= SEATS_PER_ROW &&
    String(n) === id.slice(1)
  );
}

function toTicket(r: Row) {
  let seats: string[] = [];
  try {
    seats = JSON.parse(String(r.seats)) as string[];
  } catch {}
  return {
    ref: String(r.ref),
    showtimeId: String(r.showtime_id),
    movieTitle: String(r.movie_title),
    cinemaName: String(r.cinema_name),
    city: String(r.city),
    hall: String(r.hall),
    format: String(r.format),
    dateLabel: String(r.date_label),
    showDate: r.show_date ? String(r.show_date) : null,
    time: String(r.time),
    seats,
    subtotal: Number(r.subtotal ?? 0),
    fee: Number(r.fee ?? 0),
    discount: Number(r.discount ?? 0),
    promoCode: r.promo_code ? String(r.promo_code) : null,
    total: Number(r.total),
    name: String(r.name),
    email: String(r.email),
    paymentMethod: r.payment_method ? String(r.payment_method) : null,
    purchasedAt: new Date(Number(r.paid_at ?? r.created_at)).toISOString(),
    checkedInAt: r.checked_in_at ? Number(r.checked_in_at) : null,
    status: String(r.status),
  };
}

// ---------- Promos ----------
export function validatePromo(rawCode: unknown, subtotal: number) {
  const code = typeof rawCode === "string" ? rawCode.trim().toUpperCase().slice(0, 32) : "";
  if (!code) return fail(400, "Enter a promo code.");

  const row = getDb()
    .prepare("SELECT * FROM promo_codes WHERE upper(code) = ? AND active = 1")
    .get(code);
  if (!row) return fail(404, "Promo code not found or expired.");

  const minSubtotal = Number(row.min_subtotal ?? 0);
  if (subtotal < minSubtotal) {
    return fail(400, `This code requires at least ₦${minSubtotal.toLocaleString("en-NG")} in tickets.`);
  }

  const val = Number(row.discount_value ?? 0);
  const rawDiscount =
    row.discount_type === "percent" ? Math.round((subtotal * val) / 100) : val;
  const maxDiscount = row.max_discount ? Number(row.max_discount) : null;
  const discount = maxDiscount ? Math.min(rawDiscount, maxDiscount) : rawDiscount;

  return {
    ok: true as const,
    code: String(row.code),
    description: String(row.description),
    discount: Math.max(0, discount),
  };
}

// ---------- Availability ----------
export function getAvailability(showtimeId: string, sessionId: string) {
  const db = getDb();
  const now = Date.now();
  db.prepare("DELETE FROM holds WHERE expires_at <= ?").run(now);

  const booked = db
    .prepare("SELECT seat FROM booked_seats WHERE showtime_id = ?")
    .all(showtimeId)
    .map((r) => String(r.seat));
  const blocked = db
    .prepare("SELECT seat FROM blocked_seats WHERE showtime_id = ?")
    .all(showtimeId)
    .map((r) => String(r.seat));
  const holds = db
    .prepare("SELECT seat, session_id, expires_at FROM holds WHERE showtime_id = ?")
    .all(showtimeId);

  const unavailable = new Set<string>([...booked, ...blocked]);
  const mine: string[] = [];
  let expiresAt: number | null = null;

  for (const h of holds) {
    if (String(h.session_id) === sessionId) {
      mine.push(String(h.seat));
      const e = Number(h.expires_at);
      expiresAt = expiresAt === null ? e : Math.min(expiresAt, e);
    } else {
      unavailable.add(String(h.seat));
    }
  }
  const takenTotal = unavailable.size + mine.length;
  return {
    unavailable: Array.from(unavailable),
    booked,
    blocked,
    mine: sortSeats(mine),
    expiresAt,
    capacity: HALL_CAPACITY,
    seatsLeft: Math.max(0, HALL_CAPACITY - takenTotal),
  };
}

// ---------- Seat holds ----------
export function createHold(showtimeId: string, sessionId: string, rawSeats: unknown) {
  const showtime = getShowtime(showtimeId);
  if (!showtime || showtime.active === false) return fail(404, "Showtime not found.");
  if (!Array.isArray(rawSeats) || rawSeats.length === 0) {
    return fail(400, "Choose at least one seat.");
  }
  const unique = Array.from(new Set(rawSeats as unknown[]));
  const seats = unique.filter(isValidSeat);
  if (seats.length !== unique.length) return fail(400, "One or more seats are invalid.");
  if (seats.length > MAX_SEATS) return fail(400, `You can hold up to ${MAX_SEATS} seats.`);

  return tx((db) => {
    db.prepare("DELETE FROM holds WHERE expires_at <= ?").run(Date.now());

    const blocked = new Set(
      db
        .prepare("SELECT seat FROM blocked_seats WHERE showtime_id = ?")
        .all(showtimeId)
        .map((r) => String(r.seat))
    );
    const booked = new Set(
      db
        .prepare("SELECT seat FROM booked_seats WHERE showtime_id = ?")
        .all(showtimeId)
        .map((r) => String(r.seat))
    );
    const others = new Set(
      db
        .prepare("SELECT seat FROM holds WHERE showtime_id = ? AND session_id <> ?")
        .all(showtimeId, sessionId)
        .map((r) => String(r.seat))
    );

    const conflicts = seats.filter((s) => blocked.has(s) || booked.has(s) || others.has(s));
    if (conflicts.length > 0) {
      return fail(409, "Some seats were just taken. Please pick different ones.", conflicts);
    }

    db.prepare("DELETE FROM holds WHERE showtime_id = ? AND session_id = ?").run(
      showtimeId,
      sessionId
    );
    const expiresAt = Date.now() + HOLD_MS;
    const insert = db.prepare(
      "INSERT INTO holds (showtime_id, seat, session_id, expires_at) VALUES (?, ?, ?, ?)"
    );
    for (const s of seats) insert.run(showtimeId, s, sessionId, expiresAt);

    return { ok: true as const, seats: sortSeats(seats), expiresAt };
  });
}

export function releaseHold(showtimeId: string, sessionId: string) {
  tx((db) => {
    db.prepare("DELETE FROM holds WHERE showtime_id = ? AND session_id = ?").run(
      showtimeId,
      sessionId
    );
    db.prepare(
      "DELETE FROM bookings WHERE showtime_id = ? AND session_id = ? AND status = 'pending'"
    ).run(showtimeId, sessionId);
  });
}

// ---------- Bookings ----------
export function createBooking(input: {
  showtimeId: string;
  sessionId: string;
  name: unknown;
  email: unknown;
  phone: unknown;
  promoCode?: unknown;
  paymentMethod?: unknown;
}) {
  const showtime = getShowtime(input.showtimeId);
  const movie = showtime ? getMovie(showtime.movieId) : undefined;
  const cinema = showtime ? getCinema(showtime.cinemaId) : undefined;
  if (!showtime || showtime.active === false || !movie || !cinema) {
    return fail(404, "Showtime not found.");
  }

  const name = text(input.name, 80);
  const email = text(input.email, 120);
  const phone = text(input.phone, 30);
  const paymentMethod = text(input.paymentMethod, 30) || "card";
  if (name.length < 2) return fail(400, "Enter your full name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(400, "Enter a valid email address.");
  if (phone.replace(/\D/g, "").length < 7) return fail(400, "Enter a valid phone number.");

  return tx((db) => {
    db.prepare("DELETE FROM holds WHERE expires_at <= ?").run(Date.now());

    const held = sortSeats(
      db
        .prepare("SELECT seat FROM holds WHERE showtime_id = ? AND session_id = ?")
        .all(input.showtimeId, input.sessionId)
        .map((r) => String(r.seat))
    );
    if (held.length === 0) {
      return fail(409, "Your seat hold expired. Please choose your seats again.");
    }

    const basePricing = priceSeats(showtime.price, held);
    let discount = 0;
    let appliedCode: string | null = null;
    if (typeof input.promoCode === "string" && input.promoCode.trim()) {
      const p = validatePromo(input.promoCode, basePricing.subtotal);
      if (!p.ok) return p;
      discount = p.discount;
      appliedCode = p.code;
    }

    const price = priceSeats(showtime.price, held, discount);
    const showDate = showtime.showDate ?? lagosIsoDate(showtime.day);
    const dateLabel = formatIsoDate(showDate);

    // one pending booking per session and showtime
    db.prepare(
      "DELETE FROM bookings WHERE session_id = ? AND showtime_id = ? AND status = 'pending'"
    ).run(input.sessionId, input.showtimeId);

    const ref = newRef();

    db.prepare(
      `INSERT INTO bookings (ref, showtime_id, session_id, movie_title, cinema_name, city, hall, format,
         date_label, show_date, time, seats, subtotal, fee, discount, promo_code, total, name, email, phone, payment_method, status, created_at, paid_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, NULL)`
    ).run(
      ref,
      input.showtimeId,
      input.sessionId,
      movie.title,
      cinema.name,
      cinema.city,
      showtime.hall,
      showtime.format,
      dateLabel,
      showDate,
      showtime.time,
      JSON.stringify(held),
      price.subtotal,
      price.fee,
      price.discount,
      appliedCode,
      price.total,
      name,
      email,
      phone,
      paymentMethod,
      Date.now()
    );

    return { ok: true as const, ref, seats: held, ...price, promoCode: appliedCode };
  });
}

// Called by demo payment or Paystack verification/webhook.
export function markPaid(
  ref: string,
  opts: { provider: string; providerRef?: string; sessionId?: string; paymentMethod?: string }
) {
  return tx((db) => {
    const b = db.prepare("SELECT * FROM bookings WHERE ref = ?").get(ref);
    if (!b) return fail(404, "Booking not found.");
    if (opts.sessionId && String(b.session_id) !== opts.sessionId) {
      return fail(403, "This booking belongs to another session.");
    }
    if (String(b.status) === "paid") return { ok: true as const, ticket: toTicket(b) };
    if (String(b.status) !== "pending") return fail(409, "This booking can no longer be paid.");

    const showtimeId = String(b.showtime_id);
    const sessionId = String(b.session_id);
    const seats = JSON.parse(String(b.seats)) as string[];

    db.prepare("DELETE FROM holds WHERE expires_at <= ?").run(Date.now());
    const blocked = new Set(
      db
        .prepare("SELECT seat FROM blocked_seats WHERE showtime_id = ?")
        .all(showtimeId)
        .map((r) => String(r.seat))
    );
    const booked = new Set(
      db
        .prepare("SELECT seat FROM booked_seats WHERE showtime_id = ?")
        .all(showtimeId)
        .map((r) => String(r.seat))
    );
    const others = new Set(
      db
        .prepare("SELECT seat FROM holds WHERE showtime_id = ? AND session_id <> ?")
        .all(showtimeId, sessionId)
        .map((r) => String(r.seat))
    );
    const conflicts = seats.filter((s) => blocked.has(s) || booked.has(s) || others.has(s));
    if (conflicts.length > 0) {
      db.prepare("UPDATE bookings SET status = 'failed' WHERE ref = ?").run(ref);
      return fail(409, "Those seats were taken before payment completed.", conflicts);
    }

    const insertSeat = db.prepare(
      "INSERT INTO booked_seats (showtime_id, seat, booking_ref) VALUES (?, ?, ?)"
    );
    for (const s of seats) insertSeat.run(showtimeId, s, ref);

    db.prepare("DELETE FROM holds WHERE showtime_id = ? AND session_id = ?").run(
      showtimeId,
      sessionId
    );

    const now = Date.now();
    const method = opts.paymentMethod ?? (b.payment_method ? String(b.payment_method) : opts.provider);
    db.prepare(
      "UPDATE bookings SET status = 'paid', paid_at = ?, payment_method = ? WHERE ref = ?"
    ).run(now, method, ref);

    if (b.promo_code) {
      db.prepare("UPDATE promo_codes SET uses_count = uses_count + 1 WHERE code = ?").run(
        String(b.promo_code)
      );
    }

    db.prepare(
      "INSERT INTO payments (booking_ref, provider, provider_ref, amount, status, created_at) VALUES (?, ?, ?, ?, 'success', ?)"
    ).run(ref, opts.provider, opts.providerRef ?? null, Number(b.total), now);

    const updated = db.prepare("SELECT * FROM bookings WHERE ref = ?").get(ref) as Row;
    return { ok: true as const, ticket: toTicket(updated) };
  });
}

export function cancelPendingBooking(ref: string, sessionId: string) {
  return tx((db) => {
    const b = db.prepare("SELECT * FROM bookings WHERE ref = ?").get(ref);
    if (!b) return fail(404, "Booking not found.");
    if (String(b.session_id) !== sessionId) return fail(403, "Unauthorized.");
    if (String(b.status) === "paid") return fail(409, "Paid bookings cannot be cancelled here.");
    db.prepare("UPDATE bookings SET status = 'cancelled' WHERE ref = ?").run(ref);
    db.prepare("DELETE FROM holds WHERE showtime_id = ? AND session_id = ?").run(
      String(b.showtime_id),
      sessionId
    );
    return { ok: true as const };
  });
}

export function getBookings(refs: string[]) {
  const db = getDb();
  const out: ReturnType<typeof toTicket>[] = [];
  for (const ref of refs.slice(0, 50)) {
    const normalized = ref.trim().toUpperCase();
    if (!/^SN-[A-Z0-9]{6,20}$/.test(normalized)) continue;
    const row = db.prepare("SELECT * FROM bookings WHERE ref = ?").get(normalized);
    if (row) out.push(toTicket(row));
  }
  return out;
}

// Find paid tickets by the email + phone used at checkout (no account needed).
export function lookupTickets(email: string, phone: string) {
  const e = email.trim().toLowerCase();
  const p = phone.replace(/\D/g, "").slice(-10);
  if (!e || p.length < 7) return [];
  const rows = getDb()
    .prepare(
      "SELECT * FROM bookings WHERE lower(email) = ? AND status = 'paid' ORDER BY paid_at DESC LIMIT 20"
    )
    .all(e);
  return rows
    .filter((r) => String(r.phone).replace(/\D/g, "").slice(-10) === p)
    .map((r) => ({ ...toTicket(r), email: "" }));
}
