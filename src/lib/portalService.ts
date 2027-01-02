import crypto from "node:crypto";
import { getDb, tx } from "./db";
import type { PartnerBranch, PartnerHall, PartnerScanner } from "@/types";
import { getCinema, getMovie, getShowtime, listCinemas, listMovies, listShowtimes, slugifyId } from "./catalogService";
import { HALL_CAPACITY } from "./seats";
import { isValidSeat } from "./bookingService";
import { formatShowDate, lagosIsoDate } from "@/utils/dates";
import { INVITE_MS, hashPassword, type Staff } from "./staffAuth";

export const CAPACITY = HALL_CAPACITY;

export type PortalFail = { ok: false; status: number; error: string };
const fail = (status: number, error: string): PortalFail => ({ ok: false, status, error });

export function allowedCinemas(staff: Staff) {
  const all = listCinemas({ includeInactive: true });
  return staff.role === "admin" ? all : all.filter((c) => c.id === staff.cinemaId);
}

export function canAccess(staff: Staff, cinemaId: string) {
  return staff.role === "admin" || staff.cinemaId === cinemaId;
}

function seatList(json: unknown): string[] {
  try {
    return JSON.parse(String(json)) as string[];
  } catch {
    return [];
  }
}

// ---------- Dashboard ----------
export function getOverview(
  staff: Staff,
  requestedCinemaId?: string | null,
  dayFilter: string = "today"
) {
  const list = allowedCinemas(staff);
  const cinema = list.find((c) => c.id === requestedCinemaId) ?? list[0];
  if (!cinema) return null;

  const db = getDb();
  const paid = db
    .prepare(
      `SELECT b.seats, b.subtotal, b.checked_in_at
       FROM bookings b
       LEFT JOIN showtimes s ON s.id = b.showtime_id
       WHERE b.status = 'paid'
         AND (s.cinema_id = ? OR b.cinema_name = ?)`
    )
    .all(cinema.id, cinema.name);

  let tickets = 0;
  let sales = 0;
  let checkedIn = 0;
  for (const r of paid) {
    const n = seatList(r.seats).length;
    tickets += n;
    sales += Number(r.subtotal);
    if (r.checked_in_at) checkedIn += n;
  }

  const refundsRow = db
    .prepare(
      `SELECT COUNT(*) AS n
       FROM bookings b
       LEFT JOIN showtimes s ON s.id = b.showtime_id
       WHERE b.status = 'refund_due'
         AND (s.cinema_id = ? OR b.cinema_name = ?)`
    )
    .get(cinema.id, cinema.name);
  const refundsDue = Number(refundsRow?.n ?? 0);

  let allShows = listShowtimes({
    cinemaId: cinema.id,
    includeInactive: true,
    includePast: false,
  });

  if (dayFilter === "today") {
    const today = lagosIsoDate(0);
    allShows = allShows.filter((s) => s.showDate === today);
  } else if (dayFilter === "tomorrow") {
    const tmr = lagosIsoDate(1);
    allShows = allShows.filter((s) => s.showDate === tmr);
  }

  const movieMap = new Map(listMovies().map((m) => [m.id, m.title]));

  const shows = allShows
    .sort((a, b) => (a.showDate ?? "").localeCompare(b.showDate ?? "") || a.time.localeCompare(b.time))
    .map((s) => {
      const rows = db
        .prepare("SELECT seats, checked_in_at FROM bookings WHERE status = 'paid' AND showtime_id = ?")
        .all(s.id);
      let sold = 0;
      let inside = 0;
      for (const r of rows) {
        const n = seatList(r.seats).length;
        sold += n;
        if (r.checked_in_at) inside += n;
      }
      const blockedCount = Number(
        db.prepare("SELECT COUNT(*) AS n FROM blocked_seats WHERE showtime_id = ?").get(s.id)?.n ?? 0
      );
      return {
        id: s.id,
        movieId: s.movieId,
        movie: movieMap.get(s.movieId) ?? "Unknown movie",
        showDate: s.showDate ?? lagosIsoDate(s.day),
        dateLabel: s.dateLabel ?? formatShowDate(s.day),
        time: s.time,
        hall: s.hall,
        format: s.format,
        price: s.price,
        active: s.active !== false,
        sold,
        blocked: blockedCount,
        checkedIn: inside,
        capacity: CAPACITY,
      };
    });

  const recentBookings = db
    .prepare(
      `SELECT b.ref, b.movie_title, b.date_label, b.time, b.hall, b.seats, b.total, b.name, b.phone,
              b.status, b.payment_method, b.checked_in_at, b.paid_at, b.created_at
       FROM bookings b
       LEFT JOIN showtimes s ON s.id = b.showtime_id
       WHERE b.status IN ('paid', 'refund_due', 'refunded')
         AND (s.cinema_id = ? OR b.cinema_name = ?)
       ORDER BY COALESCE(b.paid_at, b.created_at) DESC
       LIMIT 35`
    )
    .all(cinema.id, cinema.name)
    .map((b) => ({
      ref: String(b.ref),
      movieTitle: String(b.movie_title),
      dateLabel: String(b.date_label),
      time: String(b.time),
      hall: String(b.hall),
      seats: seatList(b.seats),
      total: Number(b.total),
      name: String(b.name),
      phone: String(b.phone),
      status: String(b.status),
      paymentMethod: b.payment_method ? String(b.payment_method) : "card",
      checkedInAt: b.checked_in_at ? Number(b.checked_in_at) : null,
      createdAt: Number(b.paid_at ?? b.created_at),
    }));

  const parseLeadJson = <T,>(raw: unknown): T[] => {
    if (typeof raw !== "string" || !raw) return [];
    try {
      const v = JSON.parse(raw);
      return Array.isArray(v) ? (v as T[]) : [];
    } catch {
      return [];
    }
  };

  const leads =
    staff.role === "admin"
      ? db
          .prepare(
            `SELECT id, cinema, city, area, address, cac_number, maps_url, halls_count,
                    name, phone, email, status, notes, created_at,
                    registered_business_name, business_phone, business_email,
                    owner_name, owner_phone, owner_email,
                    signatory_name, signatory_role, signatory_phone, signatory_email,
                    bank_name, account_number, account_name,
                    ticket_prices, usual_showtimes, online_seats_allocation,
                    branches_json, halls_json, scanners_json,
                    cac_certificate_path, cac_certificate_name,
                    signed_agreement_path, signed_agreement_name
             FROM cinema_leads ORDER BY created_at DESC LIMIT 50`
          )
          .all()
          .map((l) => ({
            id: Number(l.id),
            cinema: String(l.cinema ?? ""),
            city: String(l.city ?? ""),
            area: l.area ? String(l.area) : "",
            address: l.address ? String(l.address) : "",
            cac_number: l.cac_number ? String(l.cac_number) : "",
            maps_url: l.maps_url ? String(l.maps_url) : "",
            halls_count: l.halls_count ? Number(l.halls_count) : 0,
            name: String(l.name ?? ""),
            phone: String(l.phone ?? ""),
            email: String(l.email ?? ""),
            status: String(l.status ?? "new"),
            notes: l.notes ? String(l.notes) : "",
            created_at: Number(l.created_at ?? 0),
            registered_business_name: l.registered_business_name ? String(l.registered_business_name) : "",
            business_phone: l.business_phone ? String(l.business_phone) : "",
            business_email: l.business_email ? String(l.business_email) : "",
            owner_name: l.owner_name ? String(l.owner_name) : "",
            owner_phone: l.owner_phone ? String(l.owner_phone) : "",
            owner_email: l.owner_email ? String(l.owner_email) : "",
            signatory_name: l.signatory_name ? String(l.signatory_name) : "",
            signatory_role: l.signatory_role ? String(l.signatory_role) : "",
            signatory_phone: l.signatory_phone ? String(l.signatory_phone) : "",
            signatory_email: l.signatory_email ? String(l.signatory_email) : "",
            bank_name: l.bank_name ? String(l.bank_name) : "",
            account_number: l.account_number ? String(l.account_number) : "",
            account_name: l.account_name ? String(l.account_name) : "",
            ticket_prices: l.ticket_prices ? String(l.ticket_prices) : "",
            usual_showtimes: l.usual_showtimes ? String(l.usual_showtimes) : "",
            online_seats_allocation: l.online_seats_allocation ? String(l.online_seats_allocation) : "",
            branches: parseLeadJson(l.branches_json),
            halls: parseLeadJson(l.halls_json),
            scanners: parseLeadJson(l.scanners_json),
            has_cac_certificate: Boolean(l.cac_certificate_path),
            cac_certificate_name: l.cac_certificate_name ? String(l.cac_certificate_name) : "",
            has_signed_agreement: Boolean(l.signed_agreement_path),
            signed_agreement_name: l.signed_agreement_name ? String(l.signed_agreement_name) : "",
          }))
      : [];

  const movies = listMovies();
  const promos =
    staff.role === "admin"
      ? db
          .prepare("SELECT * FROM promo_codes ORDER BY code ASC")
          .all()
          .map((p) => ({
            code: String(p.code),
            description: String(p.description),
            discountType: String(p.discount_type),
            discountValue: Number(p.discount_value),
            minSubtotal: Number(p.min_subtotal),
            maxDiscount: p.max_discount ? Number(p.max_discount) : null,
            active: Number(p.active) === 1,
            usesCount: Number(p.uses_count ?? 0),
          }))
      : [];

  const staffUsers =
    staff.role === "admin"
      ? db
          .prepare("SELECT id, email, name, role, cinema_id, is_owner, created_at FROM staff ORDER BY created_at DESC")
          .all()
          .map((u) => ({
            id: Number(u.id),
            email: String(u.email),
            name: String(u.name),
            role: String(u.role),
            cinemaId: u.cinema_id ? String(u.cinema_id) : null,
            isOwner: Number(u.is_owner ?? 0) === 1,
            createdAt: Number(u.created_at),
          }))
      : staff.isOwner && staff.cinemaId
      ? db
          .prepare(
            "SELECT id, email, name, role, cinema_id, is_owner, created_at FROM staff WHERE cinema_id = ? ORDER BY created_at DESC"
          )
          .all(staff.cinemaId)
          .map((u) => ({
            id: Number(u.id),
            email: String(u.email),
            name: String(u.name),
            role: String(u.role),
            cinemaId: u.cinema_id ? String(u.cinema_id) : null,
            isOwner: Number(u.is_owner ?? 0) === 1,
            createdAt: Number(u.created_at),
          }))
      : [];

  const activeMeta = db
    .prepare("SELECT verified FROM cinemas WHERE id = ?")
    .get(cinema.id);

  return {
    role: staff.role,
    isOwner: staff.isOwner,
    cinema: {
      id: cinema.id,
      name: cinema.name,
      city: cinema.city,
      active: cinema.active !== false,
      verified: Number(activeMeta?.verified ?? 1) === 1,
    },
    cinemas: list.map((c) => {
      const subRow = db
        .prepare(
          "SELECT paystack_subaccount, bank_name, bank_code, account_number, account_name, cac_number, maps_url, halls_count, verified FROM cinemas WHERE id = ?"
        )
        .get(c.id);
      const rawAcct = subRow?.account_number ? String(subRow.account_number) : "";
      const maskedAcct = rawAcct.length >= 4 ? `******${rawAcct.slice(-4)}` : "";
      return {
        id: c.id,
        name: c.name,
        city: c.city,
        area: c.area,
        address: c.address,
        basePrice: c.basePrice,
        amenities: c.amenities,
        hallsCount: Number(subRow?.halls_count ?? c.hallsCount ?? 3),
        active: c.active !== false,
        verified: Number(subRow?.verified ?? 1) === 1,
        cacNumber: subRow?.cac_number ? String(subRow.cac_number) : "",
        mapsUrl: subRow?.maps_url ? String(subRow.maps_url) : "",
        paystackSubaccount: subRow?.paystack_subaccount ? String(subRow.paystack_subaccount) : "",
        bankName: subRow?.bank_name ? String(subRow.bank_name) : "",
        bankCode: subRow?.bank_code ? String(subRow.bank_code) : "",
        accountNumberMasked: maskedAcct,
        accountName: subRow?.account_name ? String(subRow.account_name) : "",
      };
    }),
    movies,
    totals: { tickets, sales, checkedIn, refundsDue },
    shows,
    recentBookings,
    leads,
    promos,
    staffUsers,
  };
}

// ---------- Showtime CRUD ----------
export function createPortalShowtime(
  staff: Staff,
  input: {
    movieId: unknown;
    cinemaId: unknown;
    showDate: unknown;
    time: unknown;
    hall: unknown;
    format: unknown;
    price: unknown;
  }
) {
  const movieId = typeof input.movieId === "string" ? input.movieId.trim() : "";
  const cinemaId = typeof input.cinemaId === "string" ? input.cinemaId.trim() : "";
  const showDate = typeof input.showDate === "string" ? input.showDate.trim() : "";
  const time = typeof input.time === "string" ? input.time.trim() : "";
  const hall = typeof input.hall === "string" ? input.hall.trim().slice(0, 30) : "";
  const format = input.format === "3D" || input.format === "IMAX" ? input.format : "2D";
  const price = Math.round(Number(input.price));

  if (!canAccess(staff, cinemaId)) return fail(403, "You do not have access to this cinema.");
  const movie = getMovie(movieId);
  const cinema = getCinema(cinemaId);
  if (!movie) return fail(404, "Movie not found.");
  if (!cinema) return fail(404, "Cinema not found.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(showDate)) return fail(400, "Enter a valid show date (YYYY-MM-DD).");
  if (!/^\d{2}:\d{2}$/.test(time)) return fail(400, "Enter a valid showtime (HH:MM).");
  if (hall.length < 2) return fail(400, "Enter a hall name (e.g. Hall 1).");
  if (!Number.isFinite(price) || price < 500 || price > 100000) {
    return fail(400, "Ticket price must be between ₦500 and ₦100,000.");
  }

  const db = getDb();
  const conflict = db
    .prepare(
      "SELECT id FROM showtimes WHERE cinema_id = ? AND show_date = ? AND time = ? AND lower(hall) = lower(?) AND active = 1"
    )
    .get(cinemaId, showDate, time, hall);
  if (conflict) {
    return fail(409, `${hall} already has a show scheduled at ${time} on ${showDate}.`);
  }

  const id = `${cinemaId}__${movieId}__${showDate}__${time.replace(":", "")}__${Math.random()
    .toString(36)
    .slice(2, 6)}`;

  db.prepare(
    `INSERT INTO showtimes
     (id, movie_id, cinema_id, day, show_date, time, hall, format, price, active, is_template, created_at)
     VALUES (?, ?, ?, 0, ?, ?, ?, ?, ?, 1, 0, ?)`
  ).run(id, movieId, cinemaId, showDate, time, hall, format, price, Date.now());

  if (movie.status === "coming-soon") {
    db.prepare("UPDATE movies SET status = 'now-showing' WHERE id = ?").run(movieId);
  }

  return { ok: true as const, showtime: getShowtime(id) };
}

export function updatePortalShowtime(
  staff: Staff,
  id: string,
  input: {
    showDate?: unknown;
    time?: unknown;
    hall?: unknown;
    format?: unknown;
    price?: unknown;
    active?: unknown;
  }
) {
  const existing = getShowtime(id);
  if (!existing) return fail(404, "Showtime not found.");
  if (!canAccess(staff, existing.cinemaId)) return fail(403, "Unauthorized for this cinema.");

  const showDate =
    typeof input.showDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input.showDate.trim())
      ? input.showDate.trim()
      : existing.showDate ?? lagosIsoDate(existing.day);
  const time =
    typeof input.time === "string" && /^\d{2}:\d{2}$/.test(input.time.trim())
      ? input.time.trim()
      : existing.time;
  const hall =
    typeof input.hall === "string" && input.hall.trim().length >= 2
      ? input.hall.trim().slice(0, 30)
      : existing.hall;
  const format =
    input.format === "2D" || input.format === "3D" || input.format === "IMAX"
      ? input.format
      : existing.format;
  const price =
    input.price !== undefined && Number.isFinite(Number(input.price))
      ? Math.round(Number(input.price))
      : existing.price;
  if (price < 500 || price > 100000) return fail(400, "Price must be between ₦500 and ₦100,000.");

  const active = typeof input.active === "boolean" ? (input.active ? 1 : 0) : existing.active === false ? 0 : 1;

  getDb()
    .prepare(
      "UPDATE showtimes SET show_date = ?, time = ?, hall = ?, format = ?, price = ?, active = ?, is_template = 0 WHERE id = ?"
    )
    .run(showDate, time, hall, format, price, active, id);

  return { ok: true as const, showtime: getShowtime(id) };
}

export function deletePortalShowtime(staff: Staff, id: string) {
  const existing = getShowtime(id);
  if (!existing) return fail(404, "Showtime not found.");
  if (!canAccess(staff, existing.cinemaId)) return fail(403, "Unauthorized for this cinema.");

  const db = getDb();
  const paidCount = Number(
    db.prepare("SELECT COUNT(*) AS n FROM bookings WHERE showtime_id = ? AND status = 'paid'").get(id)?.n ?? 0
  );
  if (paidCount > 0) {
    return fail(
      409,
      `This showtime has ${paidCount} paid booking(s). Deactivate sales instead of deleting.`
    );
  }
  tx((tdb) => {
    tdb.prepare("DELETE FROM holds WHERE showtime_id = ?").run(id);
    tdb.prepare("DELETE FROM blocked_seats WHERE showtime_id = ?").run(id);
    tdb.prepare("DELETE FROM showtimes WHERE id = ?").run(id);
  });
  return { ok: true as const };
}

export function toggleShowtimeSeatBlock(
  staff: Staff,
  showtimeId: string,
  seat: unknown,
  block: boolean,
  reason = "box_office"
) {
  const showtime = getShowtime(showtimeId);
  if (!showtime) return fail(404, "Showtime not found.");
  if (!canAccess(staff, showtime.cinemaId)) return fail(403, "Unauthorized.");
  if (!isValidSeat(seat)) return fail(400, "Invalid seat ID.");

  return tx((db) => {
    const booked = db
      .prepare("SELECT 1 FROM booked_seats WHERE showtime_id = ? AND seat = ?")
      .get(showtimeId, seat);
    if (booked) return fail(409, `Seat ${seat} already has a paid ticket.`);

    if (block) {
      db.prepare("DELETE FROM holds WHERE showtime_id = ? AND seat = ?").run(showtimeId, seat);
      db.prepare(
        "INSERT OR REPLACE INTO blocked_seats (showtime_id, seat, reason) VALUES (?, ?, ?)"
      ).run(showtimeId, seat, reason);
    } else {
      db.prepare("DELETE FROM blocked_seats WHERE showtime_id = ? AND seat = ?").run(showtimeId, seat);
    }
    return { ok: true as const };
  });
}

// ---------- Guest list ----------
export function getGuests(staff: Staff, showtimeId: string) {
  const showtime = getShowtime(showtimeId);
  if (!showtime || !canAccess(staff, showtime.cinemaId)) return null;

  const db = getDb();
  const rows = db
    .prepare(
      "SELECT ref, name, phone, seats, total, checked_in_at FROM bookings WHERE status = 'paid' AND showtime_id = ? ORDER BY name"
    )
    .all(showtimeId);

  const blockedSeats = db
    .prepare("SELECT seat FROM blocked_seats WHERE showtime_id = ?")
    .all(showtimeId)
    .map((r) => String(r.seat));
  const bookedSeats = db
    .prepare("SELECT seat FROM booked_seats WHERE showtime_id = ?")
    .all(showtimeId)
    .map((r) => String(r.seat));

  return {
    show: {
      id: showtime.id,
      movie: getMovie(showtime.movieId)?.title ?? "Unknown movie",
      showDate: showtime.showDate ?? lagosIsoDate(showtime.day),
      dateLabel: showtime.dateLabel ?? formatShowDate(showtime.day),
      time: showtime.time,
      hall: showtime.hall,
      format: showtime.format,
      price: showtime.price,
      capacity: CAPACITY,
      blockedSeats,
      bookedSeats,
    },
    guests: rows.map((r) => ({
      ref: String(r.ref),
      name: String(r.name),
      phone: String(r.phone),
      seats: seatList(r.seats),
      total: Number(r.total),
      checkedInAt: r.checked_in_at ? Number(r.checked_in_at) : null,
    })),
  };
}

// ---------- Check-in ----------
export type CheckResult =
  | "valid"
  | "already_used"
  | "wrong_day"
  | "wrong_cinema"
  | "not_paid"
  | "not_found"
  | "invalid";

export function checkIn(staff: Staff, code: string, force: boolean, undo = false) {
  const m = String(code).toUpperCase().match(/SN-[A-Z0-9]{6,20}/);
  if (!m) return { result: "invalid" as CheckResult };
  const ref = m[0];

  return tx((db) => {
    const b = db.prepare("SELECT * FROM bookings WHERE ref = ?").get(ref);
    if (!b) return { result: "not_found" as CheckResult };

    const info = {
      ref,
      name: String(b.name),
      movie: String(b.movie_title),
      cinema: String(b.cinema_name),
      hall: String(b.hall),
      format: String(b.format),
      time: String(b.time),
      date: String(b.date_label),
      seats: seatList(b.seats),
    };

    if (String(b.status) !== "paid") return { result: "not_paid" as CheckResult, info };

    const showtimeId = String(b.showtime_id);
    const showtime = getShowtime(showtimeId);
    const cinemaOk = showtime
      ? canAccess(staff, showtime.cinemaId)
      : staff.role === "admin" || getCinema(staff.cinemaId ?? "")?.name === String(b.cinema_name);
    if (!cinemaOk) {
      return { result: "wrong_cinema" as CheckResult, info };
    }

    if (undo) {
      db.prepare("UPDATE bookings SET checked_in_at = NULL WHERE ref = ?").run(ref);
      return { result: "valid" as CheckResult, info, checkedInAt: null };
    }

    if (b.checked_in_at) {
      return {
        result: "already_used" as CheckResult,
        info,
        checkedInAt: Number(b.checked_in_at),
      };
    }

    const todayIso = lagosIsoDate(0);
    const matchesToday =
      (b.show_date && String(b.show_date) === todayIso) ||
      String(b.date_label) === formatShowDate(0);
    if (!force && !matchesToday) {
      return { result: "wrong_day" as CheckResult, info };
    }

    const checkedInAt = Date.now();
    db.prepare("UPDATE bookings SET checked_in_at = ? WHERE ref = ? AND checked_in_at IS NULL").run(
      checkedInAt,
      ref
    );
    return { result: "valid" as CheckResult, info, checkedInAt };
  });
}

// ---------- Refunds ----------
export function resolveRefund(staff: Staff, ref: string) {
  return tx((db) => {
    const b = db.prepare("SELECT * FROM bookings WHERE ref = ?").get(ref);
    if (!b) return fail(404, "Booking not found.");
    const st = getShowtime(String(b.showtime_id));
    if (st && !canAccess(staff, st.cinemaId)) return fail(403, "Unauthorized.");
    if (String(b.status) !== "refund_due") {
      return fail(409, "Only bookings marked refund_due can be resolved here.");
    }
    db.prepare("UPDATE bookings SET status = 'refunded' WHERE ref = ?").run(ref);
    db.prepare("DELETE FROM booked_seats WHERE booking_ref = ?").run(ref);
    db.prepare(
      "INSERT INTO payments (booking_ref, provider, provider_ref, amount, status, created_at) VALUES (?, 'portal', ?, ?, 'refunded', ?)"
    ).run(ref, `REFUND-${staff.id}`, Number(b.total), Date.now());
    return { ok: true as const };
  });
}

// ---------- Admin: Movies, Cinemas, Leads, Staff, Promos ----------
export function upsertMovie(
  staff: Staff,
  input: {
    id?: unknown;
    title: unknown;
    genres: unknown;
    duration: unknown;
    rating: unknown;
    language: unknown;
    synopsis: unknown;
    status: unknown;
    posterUrl?: unknown;
    director?: unknown;
    cast?: unknown;
    tagline?: unknown;
    trailerNote?: unknown;
    featured?: unknown;
  }
) {
  const db = getDb();
  const requestedId =
    typeof input.id === "string" && input.id.trim() ? slugifyId(input.id) : "";
  const title = typeof input.title === "string" ? input.title.trim().slice(0, 120) : "";
  const id = requestedId || slugifyId(title);
  if (!id) return fail(400, "Invalid movie ID.");
  const exists = getMovie(id);
  if (exists && staff.role !== "admin") {
    return fail(403, "Only admins can edit existing movies. Contact support or upload as a new movie.");
  }
  const genres = Array.isArray(input.genres)
    ? input.genres.map((g) => String(g).trim()).filter(Boolean)
    : typeof input.genres === "string"
    ? input.genres
        .split(",")
        .map((g) => g.trim())
        .filter(Boolean)
    : [];
  const duration = Math.round(Number(input.duration));
  const rating = typeof input.rating === "string" ? input.rating.trim().slice(0, 12) : "PG";
  const language = typeof input.language === "string" ? input.language.trim().slice(0, 60) : "English";
  const synopsis = typeof input.synopsis === "string" ? input.synopsis.trim().slice(0, 500) : "";
  const status = input.status === "coming-soon" ? "coming-soon" : "now-showing";

  if (title.length < 2) return fail(400, "Enter a movie title.");
  if (genres.length === 0) return fail(400, "Enter at least one genre.");
  if (!Number.isFinite(duration) || duration < 30 || duration > 400) {
    return fail(400, "Duration must be between 30 and 400 minutes.");
  }
  if (synopsis.length < 10) return fail(400, "Enter a short synopsis (at least 10 characters).");

  const castList = Array.isArray(input.cast)
    ? input.cast.map((c) => String(c).trim()).filter(Boolean)
    : typeof input.cast === "string"
    ? input.cast
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean)
    : [];

  const posterUrl =
    typeof input.posterUrl === "string" && input.posterUrl.trim()
      ? input.posterUrl.trim().slice(0, 300)
      : null;
  const director =
    typeof input.director === "string" && input.director.trim()
      ? input.director.trim().slice(0, 100)
      : null;
  const tagline =
    typeof input.tagline === "string" && input.tagline.trim()
      ? input.tagline.trim().slice(0, 180)
      : null;
  const trailerNote =
    typeof input.trailerNote === "string" && input.trailerNote.trim()
      ? input.trailerNote.trim().slice(0, 240)
      : null;

  const featured = staff.role === "admin" && (input.featured === true || input.featured === 1) ? 1 : 0;

  if (exists) {
    db.prepare(
      `UPDATE movies
       SET title = ?, genres = ?, duration = ?, rating = ?, language = ?, synopsis = ?, status = ?,
           poster_url = COALESCE(?, poster_url), director = ?, cast_list = ?, tagline = ?, trailer_note = ?, featured = ?
       WHERE id = ?`
    ).run(
      title,
      JSON.stringify(genres),
      duration,
      rating,
      language,
      synopsis,
      status,
      posterUrl,
      director,
      JSON.stringify(castList),
      tagline,
      trailerNote,
      featured,
      id
    );
  } else {
    db.prepare(
      `INSERT INTO movies
       (id, title, genres, duration, rating, language, synopsis, status, gradient, poster_url, director, cast_list, tagline, trailer_note, featured, cinema_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'from-brand via-gold/50 to-ink', ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      title,
      JSON.stringify(genres),
      duration,
      rating,
      language,
      synopsis,
      status,
      posterUrl,
      director,
      JSON.stringify(castList),
      tagline,
      trailerNote,
      featured,
      staff.cinemaId ?? null,
      Date.now()
    );
  }
  return { ok: true as const, movie: getMovie(id) };
}

export function upsertCinema(
  staff: Staff,
  input: {
    id?: unknown;
    name: unknown;
    city: unknown;
    area: unknown;
    address: unknown;
    amenities: unknown;
    basePrice: unknown;
    hallsCount?: unknown;
    active?: unknown;
    verified?: unknown;
    cacNumber?: unknown;
    mapsUrl?: unknown;
    paystackSubaccount?: unknown;
  }
) {
  const requestedId =
    typeof input.id === "string" && input.id.trim() ? slugifyId(input.id) : "";
  const isOwnCinemaUpdate = Boolean(
    staff.isOwner && staff.cinemaId && requestedId && staff.cinemaId === requestedId
  );
  if (staff.role !== "admin" && !isOwnCinemaUpdate) {
    return fail(403, "Admin access required.");
  }
  const name = typeof input.name === "string" ? input.name.trim().slice(0, 100) : "";
  const city = typeof input.city === "string" ? input.city.trim().slice(0, 60) : "";
  const area = typeof input.area === "string" ? input.area.trim().slice(0, 60) : "";
  const address = typeof input.address === "string" ? input.address.trim().slice(0, 200) : "";
  const basePrice = Math.round(Number(input.basePrice));
  const hallsCount = Number.isFinite(Number(input.hallsCount))
    ? Math.min(30, Math.max(1, Math.round(Number(input.hallsCount))))
    : 3;
  const cacNumber =
    typeof input.cacNumber === "string" && input.cacNumber.trim()
      ? input.cacNumber.trim().toUpperCase().slice(0, 40)
      : null;
  const mapsUrl =
    typeof input.mapsUrl === "string" && input.mapsUrl.trim()
      ? input.mapsUrl.trim().slice(0, 300)
      : null;
  const paystackSubaccount =
    typeof input.paystackSubaccount === "string" && input.paystackSubaccount.trim()
      ? input.paystackSubaccount.trim().slice(0, 80)
      : null;
  const amenities = Array.isArray(input.amenities)
    ? input.amenities.map((a) => String(a).trim()).filter(Boolean)
    : typeof input.amenities === "string"
    ? input.amenities
        .split(",")
        .map((a) => a.trim())
        .filter(Boolean)
    : [];

  if (name.length < 2 || city.length < 2 || area.length < 2 || address.length < 4) {
    return fail(400, "Fill in cinema name, city, area, and full address.");
  }
  if (!Number.isFinite(basePrice) || basePrice < 500 || basePrice > 100000) {
    return fail(400, "Base price must be between ₦500 and ₦100,000.");
  }

  const citySlug = slugifyId(city);
  const id = requestedId || slugifyId(`${name}-${area}`);
  if (!id || !citySlug) return fail(400, "Invalid cinema or city name.");

  const active = input.active === false ? 0 : 1;
  const verified = input.verified === false ? 0 : 1;

  tx((db) => {
    db.prepare("INSERT OR IGNORE INTO cities (slug, name, sort_order) VALUES (?, ?, 99)").run(
      citySlug,
      city
    );
    const exists = db.prepare("SELECT active, verified FROM cinemas WHERE id = ?").get(id);
    if (exists) {
      const nextActive = staff.role === "admin" ? active : Number(exists.active ?? 0);
      const nextVerified = staff.role === "admin" ? verified : Number(exists.verified ?? 0);
      db.prepare(
        `UPDATE cinemas
         SET name = ?, city = ?, city_slug = ?, area = ?, address = ?, amenities = ?, base_price = ?,
             halls_count = ?, active = ?, verified = ?,
             cac_number = COALESCE(?, cac_number),
             maps_url = COALESCE(?, maps_url),
             paystack_subaccount = COALESCE(?, paystack_subaccount)
         WHERE id = ?`
      ).run(
        name,
        city,
        citySlug,
        area,
        address,
        JSON.stringify(amenities),
        basePrice,
        hallsCount,
        nextActive,
        nextVerified,
        cacNumber,
        mapsUrl,
        paystackSubaccount,
        id
      );
    } else {
      db.prepare(
        `INSERT INTO cinemas (id, name, city, city_slug, area, address, amenities, base_price, gradient, halls_count, active, verified, cac_number, maps_url, paystack_subaccount, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'from-brand to-ink', ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        name,
        city,
        citySlug,
        area,
        address,
        JSON.stringify(amenities),
        basePrice,
        hallsCount,
        active,
        verified,
        cacNumber,
        mapsUrl,
        paystackSubaccount,
        Date.now()
      );
    }
  });

  return { ok: true as const, cinema: getCinema(id) };
}

export function verifyCinemaStatus(staff: Staff, cinemaId: string, verified: boolean) {
  if (staff.role !== "admin") return fail(403, "Admin access required.");
  const db = getDb();
  const row = db.prepare("SELECT id FROM cinemas WHERE id = ?").get(cinemaId);
  if (!row) return fail(404, "Cinema not found.");
  db.prepare("UPDATE cinemas SET verified = ?, active = ? WHERE id = ?").run(
    verified ? 1 : 0,
    verified ? 1 : 0,
    cinemaId
  );
  return { ok: true as const };
}

export function setCinemaActiveStatus(staff: Staff, cinemaId: string, active: boolean) {
  if (staff.role !== "admin") return fail(403, "Admin access required.");
  const db = getDb();
  const row = db.prepare("SELECT id FROM cinemas WHERE id = ?").get(cinemaId);
  if (!row) return fail(404, "Cinema not found.");
  db.prepare("UPDATE cinemas SET active = ? WHERE id = ?").run(active ? 1 : 0, cinemaId);
  return { ok: true as const };
}

export function updateCinemaPayout(staff: Staff, cinemaId: string, paystackSubaccount: unknown) {
  if (!canAccess(staff, cinemaId)) return fail(403, "Unauthorized for this cinema.");
  const sub = typeof paystackSubaccount === "string" ? paystackSubaccount.trim().slice(0, 80) : "";
  if (sub && !/^ACCT_[A-Za-z0-9_]+$/.test(sub)) {
    return fail(400, "Enter a valid Paystack subaccount code starting with ACCT_.");
  }
  getDb()
    .prepare("UPDATE cinemas SET paystack_subaccount = ? WHERE id = ?")
    .run(sub || null, cinemaId);
  return { ok: true as const, paystackSubaccount: sub };
}

export function saveCinemaBankDetails(
  staff: Staff,
  cinemaId: string,
  input: {
    subaccountCode: string;
    bankName: string;
    bankCode: string;
    accountNumber: string;
    accountName: string;
  }
) {
  if (!canAccess(staff, cinemaId)) return fail(403, "Unauthorized for this cinema.");
  getDb()
    .prepare(
      `UPDATE cinemas
       SET paystack_subaccount = ?, bank_name = ?, bank_code = ?, account_number = ?, account_name = ?
       WHERE id = ?`
    )
    .run(
      input.subaccountCode,
      input.bankName,
      input.bankCode,
      input.accountNumber,
      input.accountName,
      cinemaId
    );
  return { ok: true as const };
}

export function updateLeadStatus(staff: Staff, leadId: number, status: unknown, notes?: unknown) {
  if (staff.role !== "admin") return fail(403, "Admin access required.");
  const valid = ["new", "contacted", "onboarded", "archived"];
  if (typeof status !== "string" || !valid.includes(status)) {
    return fail(400, "Invalid lead status.");
  }
  const cleanNotes = typeof notes === "string" ? notes.trim().slice(0, 300) : null;
  const db = getDb();
  const existing = db.prepare("SELECT id, status FROM cinema_leads WHERE id = ?").get(leadId);
  if (!existing) return fail(404, "Lead not found.");
  if (status === "onboarded" && String(existing.status) !== "onboarded") {
    return fail(400, 'Use the "Approve & Onboard" button to onboard this cinema and create staff accounts.');
  }
  db.prepare("UPDATE cinema_leads SET status = ?, notes = COALESCE(?, notes), updated_at = ? WHERE id = ?").run(
    status,
    cleanNotes,
    Date.now(),
    leadId
  );
  return { ok: true as const };
}

export function createStaffUser(
  staff: Staff,
  input: { name: unknown; email: unknown; role: unknown; cinemaId?: unknown; password: unknown }
) {
  const canManageCinemaStaff = Boolean(staff.isOwner && staff.cinemaId);
  if (staff.role !== "admin" && !canManageCinemaStaff) {
    return fail(403, "Admin access required.");
  }
  const name = typeof input.name === "string" ? input.name.trim().slice(0, 80) : "";
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase().slice(0, 120) : "";
  const role =
    staff.role === "admin"
      ? input.role === "admin"
        ? "admin"
        : input.role === "cinema"
        ? "cinema"
        : ""
      : "cinema";
  const cinemaId =
    staff.role === "admin"
      ? typeof input.cinemaId === "string"
        ? input.cinemaId.trim()
        : ""
      : staff.cinemaId!;
  const password = typeof input.password === "string" ? input.password : "";

  if (name.length < 2) return fail(400, "Enter staff member's name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(400, "Enter a valid email address.");
  if (!role) return fail(400, "Role must be admin or cinema.");
  if (role === "cinema" && !getCinema(cinemaId)) return fail(400, "Select a valid cinema.");
  if (password.length < 8) return fail(400, "Password must be at least 8 characters.");

  const db = getDb();
  const existing = db.prepare("SELECT id, cinema_id, is_owner FROM staff WHERE lower(email) = ?").get(email);
  if (existing && staff.role !== "admin" && String(existing.cinema_id ?? "") !== cinemaId) {
    return fail(409, "That email is already registered to another account.");
  }
  const hash = hashPassword(password);
  db.prepare(
    `INSERT INTO staff (email, name, password_hash, role, cinema_id, is_owner, created_at)
     VALUES (?, ?, ?, ?, ?, 0, ?)
     ON CONFLICT(email) DO UPDATE SET name = excluded.name, password_hash = excluded.password_hash,
       role = excluded.role, cinema_id = excluded.cinema_id`
  ).run(email, name, hash, role, role === "cinema" ? cinemaId : null, Date.now());

  return { ok: true as const };
}

export function deleteStaffUser(staff: Staff, targetId: number) {
  const canManageCinemaStaff = Boolean(staff.isOwner && staff.cinemaId);
  if (staff.role !== "admin" && !canManageCinemaStaff) {
    return fail(403, "Admin access required.");
  }
  if (staff.id === targetId) return fail(400, "You cannot remove your own active account.");
  const target = getDb()
    .prepare("SELECT id, cinema_id, is_owner FROM staff WHERE id = ?")
    .get(targetId);
  if (!target) return fail(404, "Staff user not found.");
  if (staff.role !== "admin") {
    if (String(target.cinema_id ?? "") !== staff.cinemaId || Number(target.is_owner ?? 0) === 1) {
      return fail(403, "You can only remove non-owner staff in your own cinema.");
    }
  }
  tx((db) => {
    db.prepare("DELETE FROM staff_sessions WHERE staff_id = ?").run(targetId);
    db.prepare("DELETE FROM staff WHERE id = ?").run(targetId);
  });
  return { ok: true as const };
}

export function registerCinemaAccount(input: {
  cinema: unknown;
  city: unknown;
  area: unknown;
  address: unknown;
  cacNumber: unknown;
  mapsUrl: unknown;
  hallsCount: unknown;
  basePrice: unknown;
  name: unknown;
  phone: unknown;
  email: unknown;
  password: unknown;
  acceptedTerms: unknown;
}) {
  const cinema = typeof input.cinema === "string" ? input.cinema.trim().slice(0, 100) : "";
  const city = typeof input.city === "string" ? input.city.trim().slice(0, 60) : "";
  const area = typeof input.area === "string" ? input.area.trim().slice(0, 60) : "";
  const address = typeof input.address === "string" ? input.address.trim().slice(0, 200) : "";
  const cacNumber = typeof input.cacNumber === "string" ? input.cacNumber.trim().toUpperCase().slice(0, 40) : "";
  const mapsUrl = typeof input.mapsUrl === "string" ? input.mapsUrl.trim().slice(0, 300) : "";
  const hallsCount = Math.round(Number(input.hallsCount));
  const basePrice = Math.round(Number(input.basePrice));
  const name = typeof input.name === "string" ? input.name.trim().slice(0, 80) : "";
  const phone = typeof input.phone === "string" ? input.phone.trim().slice(0, 30) : "";
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase().slice(0, 120) : "";
  const password = typeof input.password === "string" ? input.password : "";

  if (cinema.length < 2 || city.length < 2 || area.length < 2) {
    return fail(400, "Enter your cinema name, city, and area.");
  }
  if (address.length < 10) {
    return fail(400, "Enter the full physical street address of the cinema.");
  }
  if (cacNumber.length < 5) {
    return fail(400, "Enter a valid CAC / Business Registration number (e.g. RC-123456).");
  }
  if (!/^https?:\/\/.+/i.test(mapsUrl)) {
    return fail(400, "Enter a valid Google Maps link or official website URL (https://...).");
  }
  if (!Number.isFinite(hallsCount) || hallsCount < 1 || hallsCount > 30) {
    return fail(400, "Enter how many screens/halls the cinema operates (1–30).");
  }
  if (!Number.isFinite(basePrice) || basePrice < 500 || basePrice > 100000) {
    return fail(400, "Default ticket price must be between ₦500 and ₦100,000.");
  }
  if (name.length < 2) return fail(400, "Enter the cinema admin's full name.");
  if (phone.replace(/\D/g, "").length < 7) return fail(400, "Enter a valid phone number.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(400, "Enter a valid email address.");
  if (password.length < 8) return fail(400, "Password must be at least 8 characters.");
  if (input.acceptedTerms !== true) {
    return fail(400, "Please accept the Terms & Conditions to create your cinema account.");
  }

  const citySlug = slugifyId(city);
  const baseCinemaId = slugifyId(`${cinema}-${area}`);
  if (!citySlug || !baseCinemaId) return fail(400, "Invalid cinema or city name.");

  const db = getDb();
  if (db.prepare("SELECT 1 FROM staff WHERE lower(email) = ?").get(email)) {
    return fail(409, "An account with that email already exists. Please sign in instead.");
  }

  let cinemaId = baseCinemaId;
  if (db.prepare("SELECT 1 FROM cinemas WHERE id = ?").get(cinemaId)) {
    cinemaId = `${baseCinemaId}-${Math.random().toString(36).slice(2, 6)}`;
  }

  const hash = hashPassword(password);
  const now = Date.now();
  let staffId = 0;

  tx((tdb) => {
    tdb
      .prepare("INSERT OR IGNORE INTO cities (slug, name, sort_order) VALUES (?, ?, 99)")
      .run(citySlug, city);
    tdb
      .prepare(
        `INSERT INTO cinemas
         (id, name, city, city_slug, area, address, amenities, base_price, gradient, halls_count, active, verified, cac_number, maps_url, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'from-brand to-ink', ?, 0, 0, ?, ?, ?)`
      )
      .run(
        cinemaId,
        cinema,
        city,
        citySlug,
        area,
        address,
        JSON.stringify(["AC", "Digital Sound"]),
        basePrice,
        hallsCount,
        cacNumber,
        mapsUrl,
        now
      );
    tdb
      .prepare(
        `INSERT INTO cinema_leads
         (cinema, city, area, address, cac_number, maps_url, halls_count, name, phone, email, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', ?)`
      )
      .run(cinema, city, area, address, cacNumber, mapsUrl, hallsCount, name, phone, email, now);

    const res = tdb
      .prepare(
        `INSERT INTO staff (email, name, password_hash, role, cinema_id, is_owner, created_at)
         VALUES (?, ?, ?, 'cinema', ?, 1, ?)`
      )
      .run(email, name, hash, cinemaId, now) as { lastInsertRowid?: number };
    staffId = Number(res.lastInsertRowid ?? 0);
  });

  return { ok: true as const, staffId, cinemaId };
}

export function togglePromoStatus(staff: Staff, code: string, active: boolean) {
  if (staff.role !== "admin") return fail(403, "Admin access required.");
  const normalized = code.trim().toUpperCase();
  const row = getDb().prepare("SELECT code FROM promo_codes WHERE code = ?").get(normalized);
  if (!row) return fail(404, "Promo code not found.");
  getDb().prepare("UPDATE promo_codes SET active = ? WHERE code = ?").run(active ? 1 : 0, normalized);
  return { ok: true as const };
}

export function approveAndOnboardLead(staff: Staff, leadId: number) {
  if (staff.role !== "admin") return fail(403, "Admin access required.");
  const parseJson = <T,>(raw: unknown): T[] => {
    if (typeof raw !== "string" || !raw) return [];
    try {
      const v = JSON.parse(raw);
      return Array.isArray(v) ? (v as T[]) : [];
    } catch {
      return [];
    }
  };

  const createdCinemas: { id: string; name: string; city: string }[] = [];
  const createdAccounts: {
    email: string;
    name: string;
    role: string;
    inviteToken: string;
  }[] = [];
  const now = Date.now();
  const sha = (t: string) => crypto.createHash("sha256").update(t).digest("hex");

  const txResult = tx((tdb) => {
    const lead = tdb.prepare("SELECT * FROM cinema_leads WHERE id = ?").get(leadId);
    if (!lead) return fail(404, "Application not found.");
    if (String(lead.status) === "onboarded") {
      return fail(409, "This application has already been approved and onboarded.");
    }

    const branches = parseJson<PartnerBranch>(lead.branches_json);
    if (branches.length === 0) {
      branches.push({
        name: String(lead.cinema ?? "").trim(),
        city: String(lead.city ?? "").trim(),
        area: String(lead.area ?? "").trim() || "Central",
        address: String(lead.address ?? "").trim() || "Address pending",
        mapsUrl: String(lead.maps_url ?? "").trim(),
      });
    }

    const halls = parseJson<PartnerHall>(lead.halls_json);
    const scanners = parseJson<PartnerScanner>(lead.scanners_json);

    const priceMatch = String(lead.ticket_prices ?? "")
      .replace(/,/g, "")
      .match(/\b(\d{3,6})\b/);
    const parsedPrice = priceMatch ? Number(priceMatch[1]) : 4000;
    const basePrice = parsedPrice >= 500 && parsedPrice <= 100000 ? parsedPrice : 4000;

    const cacNumber = String(lead.cac_number ?? "").trim().toUpperCase() || null;
    const bankName = String(lead.bank_name ?? "").trim() || null;
    const accountNumber = String(lead.account_number ?? "").trim() || null;
    const accountName = String(lead.account_name ?? "").trim() || null;

    if (cacNumber) {
      const dupCac = tdb
        .prepare("SELECT name, city FROM cinemas WHERE upper(cac_number) = ? LIMIT 1")
        .get(cacNumber);
      if (dupCac) {
        return fail(
          409,
          `A cinema with CAC number ${cacNumber} is already onboarded (${String(dupCac.name)}, ${String(dupCac.city)}).`
        );
      }
    }

    for (const b of branches) {
      const city = b.city.trim() || "Lagos";
      const name = b.name.trim() || String(lead.cinema ?? "Partner Cinema");
      const dupBranch = tdb
        .prepare("SELECT id FROM cinemas WHERE lower(name) = lower(?) AND lower(city) = lower(?) LIMIT 1")
        .get(name, city);
      if (dupBranch) {
        return fail(409, `Cinema "${name}" in ${city} is already onboarded.`);
      }
    }

    for (const b of branches) {
      const city = b.city.trim() || "Lagos";
      const area = b.area.trim() || "Central";
      const name = b.name.trim() || String(lead.cinema ?? "Partner Cinema");
      const address = b.address.trim() || "Address pending";
      const citySlug = slugifyId(city) || "lagos";
      const baseId = slugifyId(`${name}-${area}`) || `cinema-${now}`;

      let cinemaId = baseId;
      if (tdb.prepare("SELECT 1 FROM cinemas WHERE id = ?").get(cinemaId)) {
        cinemaId = `${baseId}-${Math.random().toString(36).slice(2, 6)}`;
      }

      const branchHallsCount =
        halls.filter((h) => h.branchName.trim().toLowerCase() === name.toLowerCase()).length ||
        (branches.length === 1 ? halls.length : 0) ||
        Number(lead.halls_count ?? 3) ||
        3;

      tdb.prepare("INSERT OR IGNORE INTO cities (slug, name, sort_order) VALUES (?, ?, 99)").run(citySlug, city);
      tdb
        .prepare(
          `INSERT INTO cinemas
           (id, name, city, city_slug, area, address, amenities, base_price, gradient, halls_count, active, verified, cac_number, maps_url, bank_name, account_number, account_name, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'from-brand to-ink', ?, 1, 1, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          cinemaId,
          name,
          city,
          citySlug,
          area,
          address,
          JSON.stringify(["AC", "Digital Sound"]),
          basePrice,
          Math.max(1, branchHallsCount),
          cacNumber,
          b.mapsUrl || String(lead.maps_url ?? "") || null,
          bankName,
          accountNumber,
          accountName,
          now
        );

      createdCinemas.push({ id: cinemaId, name, city });
    }

    const primaryCinemaId = createdCinemas[0]?.id;
    const ownerEmail = String(lead.email || lead.owner_email || "").trim().toLowerCase();
    const ownerName = String(lead.name || lead.owner_name || "Cinema Admin").trim();

    if (primaryCinemaId && ownerEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail)) {
      const existingOwner = tdb.prepare("SELECT 1 FROM staff WHERE lower(email) = ?").get(ownerEmail);
      if (!existingOwner) {
        const placeholderPass = crypto.randomBytes(24).toString("base64url");
        const ins = tdb
          .prepare(
            `INSERT INTO staff (email, name, password_hash, role, cinema_id, is_owner, created_at)
             VALUES (?, ?, ?, 'cinema', ?, 1, ?)`
          )
          .run(ownerEmail, ownerName, hashPassword(placeholderPass), primaryCinemaId, now) as {
          lastInsertRowid?: number;
        };
        const staffId = Number(ins.lastInsertRowid ?? 0);
        const inviteToken = crypto.randomBytes(32).toString("base64url");
        tdb
          .prepare(
            `INSERT INTO staff_invites (token_hash, staff_id, email, cinema_id, expires_at, used_at, created_at)
             VALUES (?, ?, ?, ?, ?, NULL, ?)`
          )
          .run(sha(inviteToken), staffId, ownerEmail, primaryCinemaId, now + INVITE_MS, now);
        createdAccounts.push({ email: ownerEmail, name: ownerName, role: "Owner", inviteToken });
      }
    }

    for (const sc of scanners) {
      const scEmail = sc.email.trim().toLowerCase();
      const scName = sc.name.trim() || "Door Scanner";
      if (!primaryCinemaId || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(scEmail)) continue;
      const existingSc = tdb.prepare("SELECT 1 FROM staff WHERE lower(email) = ?").get(scEmail);
      if (!existingSc) {
        const placeholderPass = crypto.randomBytes(24).toString("base64url");
        const ins = tdb
          .prepare(
            `INSERT INTO staff (email, name, password_hash, role, cinema_id, is_owner, created_at)
             VALUES (?, ?, ?, 'cinema', ?, 0, ?)`
          )
          .run(scEmail, scName, hashPassword(placeholderPass), primaryCinemaId, now) as {
          lastInsertRowid?: number;
        };
        const staffId = Number(ins.lastInsertRowid ?? 0);
        const inviteToken = crypto.randomBytes(32).toString("base64url");
        tdb
          .prepare(
            `INSERT INTO staff_invites (token_hash, staff_id, email, cinema_id, expires_at, used_at, created_at)
             VALUES (?, ?, ?, ?, ?, NULL, ?)`
          )
          .run(sha(inviteToken), staffId, scEmail, primaryCinemaId, now + INVITE_MS, now);
        createdAccounts.push({ email: scEmail, name: scName, role: "Scanner", inviteToken });
      }
    }

    tdb
      .prepare("UPDATE cinema_leads SET status = 'onboarded', updated_at = ? WHERE id = ?")
      .run(now, leadId);
    return null;
  });

  if (txResult) return txResult;
  return { ok: true as const, cinemas: createdCinemas, accounts: createdAccounts };
}

export function getAdminOverview(staff: Staff, query = "") {
  if (staff.role !== "admin") return null;
  const db = getDb();

  const totalsRow = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN status = 'paid' THEN total ELSE 0 END), 0) AS gross_sales,
         COALESCE(SUM(CASE WHEN status = 'paid' THEN fee ELSE 0 END), 0) AS platform_fees,
         COALESCE(SUM(CASE WHEN status = 'paid' THEN discount ELSE 0 END), 0) AS total_discounts,
         COALESCE(SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END), 0) AS paid_bookings,
         COALESCE(SUM(CASE WHEN status = 'refunded' THEN 1 ELSE 0 END), 0) AS refunded_bookings
       FROM bookings`
    )
    .get();

  const paidSeatsRows = db
    .prepare("SELECT seats, checked_in_at FROM bookings WHERE status = 'paid'")
    .all();
  let paidTickets = 0;
  let checkedInTickets = 0;
  for (const r of paidSeatsRows) {
    const count = seatList(r.seats).length;
    paidTickets += count;
    if (r.checked_in_at) checkedInTickets += count;
  }

  const cinemaRows = db
    .prepare(
      `SELECT c.id, c.name, c.city, c.area, c.address, c.base_price, c.halls_count,
              c.active, c.verified, c.cac_number, c.maps_url, c.paystack_subaccount,
              c.bank_name, c.account_number, c.account_name, c.created_at,
              COALESCE(SUM(CASE WHEN b.status = 'paid' THEN b.total ELSE 0 END), 0) AS gross_sales,
              COALESCE(SUM(CASE WHEN b.status = 'paid' THEN b.fee ELSE 0 END), 0) AS platform_fees,
              COALESCE(COUNT(CASE WHEN b.status = 'paid' THEN 1 END), 0) AS paid_bookings
       FROM cinemas c
       LEFT JOIN showtimes s ON s.cinema_id = c.id
       LEFT JOIN bookings b ON b.showtime_id = s.id
       GROUP BY c.id
       ORDER BY c.created_at DESC`
    )
    .all()
    .map((c) => ({
      id: String(c.id),
      name: String(c.name),
      city: String(c.city),
      area: String(c.area),
      address: String(c.address),
      basePrice: Number(c.base_price),
      hallsCount: Number(c.halls_count ?? 3),
      active: Number(c.active ?? 1) === 1,
      verified: Number(c.verified ?? 1) === 1,
      cacNumber: c.cac_number ? String(c.cac_number) : "",
      mapsUrl: c.maps_url ? String(c.maps_url) : "",
      paystackSubaccount: c.paystack_subaccount ? String(c.paystack_subaccount) : "",
      bankName: c.bank_name ? String(c.bank_name) : "",
      accountNumber: c.account_number ? String(c.account_number) : "",
      accountName: c.account_name ? String(c.account_name) : "",
      grossSales: Number(c.gross_sales ?? 0),
      platformFees: Number(c.platform_fees ?? 0),
      paidBookings: Number(c.paid_bookings ?? 0),
    }));

  const q = query.trim().toLowerCase();
  const bookingsSql = q
    ? `SELECT ref, movie_title, cinema_name, city, hall, date_label, time, seats,
              subtotal, fee, discount, total, name, email, phone, payment_method, status, created_at, paid_at, checked_in_at
       FROM bookings
       WHERE lower(ref) LIKE ? OR lower(name) LIKE ? OR lower(email) LIKE ? OR lower(phone) LIKE ?
          OR lower(movie_title) LIKE ? OR lower(cinema_name) LIKE ?
       ORDER BY COALESCE(paid_at, created_at) DESC
       LIMIT 60`
    : `SELECT ref, movie_title, cinema_name, city, hall, date_label, time, seats,
              subtotal, fee, discount, total, name, email, phone, payment_method, status, created_at, paid_at, checked_in_at
       FROM bookings
       ORDER BY COALESCE(paid_at, created_at) DESC
       LIMIT 60`;
  const like = `%${q}%`;
  const bookingsRows = q
    ? db.prepare(bookingsSql).all(like, like, like, like, like, like)
    : db.prepare(bookingsSql).all();

  const bookings = bookingsRows.map((b) => ({
    ref: String(b.ref),
    movieTitle: String(b.movie_title),
    cinemaName: String(b.cinema_name),
    city: String(b.city),
    hall: String(b.hall),
    dateLabel: String(b.date_label),
    time: String(b.time),
    seats: seatList(b.seats),
    subtotal: Number(b.subtotal),
    fee: Number(b.fee),
    discount: Number(b.discount ?? 0),
    total: Number(b.total),
    name: String(b.name),
    email: String(b.email),
    phone: String(b.phone),
    paymentMethod: b.payment_method ? String(b.payment_method) : "online",
    status: String(b.status),
    checkedInAt: b.checked_in_at ? Number(b.checked_in_at) : null,
    createdAt: Number(b.paid_at ?? b.created_at),
  }));

  const parseLeadJson = <T,>(raw: unknown): T[] => {
    if (typeof raw !== "string" || !raw) return [];
    try {
      const v = JSON.parse(raw);
      return Array.isArray(v) ? (v as T[]) : [];
    } catch {
      return [];
    }
  };

  const leads = db
    .prepare(
      `SELECT id, cinema, city, area, address, cac_number, maps_url, halls_count,
              name, phone, email, status, notes, created_at,
              registered_business_name, business_phone, business_email,
              owner_name, owner_phone, owner_email,
              signatory_name, signatory_role, signatory_phone, signatory_email,
              bank_name, account_number, account_name,
              ticket_prices, usual_showtimes, online_seats_allocation,
              branches_json, halls_json, scanners_json,
              cac_certificate_path, cac_certificate_name,
              signed_agreement_path, signed_agreement_name
       FROM cinema_leads ORDER BY created_at DESC LIMIT 100`
    )
    .all()
    .map((l) => ({
      id: Number(l.id),
      cinema: String(l.cinema ?? ""),
      city: String(l.city ?? ""),
      area: l.area ? String(l.area) : "",
      address: l.address ? String(l.address) : "",
      cac_number: l.cac_number ? String(l.cac_number) : "",
      maps_url: l.maps_url ? String(l.maps_url) : "",
      halls_count: l.halls_count ? Number(l.halls_count) : 0,
      name: String(l.name ?? ""),
      phone: String(l.phone ?? ""),
      email: String(l.email ?? ""),
      status: String(l.status ?? "new"),
      notes: l.notes ? String(l.notes) : "",
      created_at: Number(l.created_at ?? 0),
      registered_business_name: l.registered_business_name ? String(l.registered_business_name) : "",
      business_phone: l.business_phone ? String(l.business_phone) : "",
      business_email: l.business_email ? String(l.business_email) : "",
      owner_name: l.owner_name ? String(l.owner_name) : "",
      owner_phone: l.owner_phone ? String(l.owner_phone) : "",
      owner_email: l.owner_email ? String(l.owner_email) : "",
      signatory_name: l.signatory_name ? String(l.signatory_name) : "",
      signatory_role: l.signatory_role ? String(l.signatory_role) : "",
      signatory_phone: l.signatory_phone ? String(l.signatory_phone) : "",
      signatory_email: l.signatory_email ? String(l.signatory_email) : "",
      bank_name: l.bank_name ? String(l.bank_name) : "",
      account_number: l.account_number ? String(l.account_number) : "",
      account_name: l.account_name ? String(l.account_name) : "",
      ticket_prices: l.ticket_prices ? String(l.ticket_prices) : "",
      usual_showtimes: l.usual_showtimes ? String(l.usual_showtimes) : "",
      online_seats_allocation: l.online_seats_allocation ? String(l.online_seats_allocation) : "",
      branches: parseLeadJson<PartnerBranch>(l.branches_json),
      halls: parseLeadJson<PartnerHall>(l.halls_json),
      scanners: parseLeadJson<PartnerScanner>(l.scanners_json),
      has_cac_certificate: Boolean(l.cac_certificate_path),
      cac_certificate_name: l.cac_certificate_name ? String(l.cac_certificate_name) : "",
      has_signed_agreement: Boolean(l.signed_agreement_path),
      signed_agreement_name: l.signed_agreement_name ? String(l.signed_agreement_name) : "",
    }));

  const movies = listMovies();
  const promos = db
    .prepare("SELECT * FROM promo_codes ORDER BY code ASC")
    .all()
    .map((p) => ({
      code: String(p.code),
      description: String(p.description),
      discountType: String(p.discount_type),
      discountValue: Number(p.discount_value),
      minSubtotal: Number(p.min_subtotal),
      maxDiscount: p.max_discount ? Number(p.max_discount) : null,
      active: Number(p.active) === 1,
      usesCount: Number(p.uses_count ?? 0),
    }));

  const staffUsers = db
    .prepare("SELECT id, email, name, role, cinema_id, is_owner, created_at FROM staff ORDER BY created_at DESC")
    .all()
    .map((u) => ({
      id: Number(u.id),
      email: String(u.email),
      name: String(u.name),
      role: String(u.role),
      cinemaId: u.cinema_id ? String(u.cinema_id) : null,
      isOwner: Number(u.is_owner ?? 0) === 1,
      createdAt: Number(u.created_at),
    }));

  return {
    totals: {
      grossSales: Number(totalsRow?.gross_sales ?? 0),
      platformFees: Number(totalsRow?.platform_fees ?? 0),
      totalDiscounts: Number(totalsRow?.total_discounts ?? 0),
      paidBookings: Number(totalsRow?.paid_bookings ?? 0),
      refundedBookings: Number(totalsRow?.refunded_bookings ?? 0),
      paidTickets,
      checkedInTickets,
      totalCinemas: cinemaRows.length,
      activeCinemas: cinemaRows.filter((c) => c.active).length,
      pendingCinemas: cinemaRows.filter((c) => !c.verified).length,
      pendingLeads: leads.filter((l) => l.status === "new" || l.status === "contacted").length,
      totalMovies: movies.length,
    },
    cinemas: cinemaRows,
    bookings,
    leads,
    movies,
    promos,
    staffUsers,
  };
}
