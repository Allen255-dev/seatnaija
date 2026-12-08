import { getDb, tx } from "./db";
import { getCinema, getMovie, getShowtime, listCinemas, listMovies, listShowtimes, slugifyId } from "./catalogService";
import { HALL_CAPACITY } from "./seats";
import { isValidSeat } from "./bookingService";
import { formatShowDate, lagosIsoDate } from "@/utils/dates";
import { hashPassword, type Staff } from "./staffAuth";

export const CAPACITY = HALL_CAPACITY;

export type PortalFail = { ok: false; status: number; error: string };
const fail = (status: number, error: string): PortalFail => ({ ok: false, status, error });

export function allowedCinemas(staff: Staff) {
  const all = listCinemas({ includeInactive: staff.role === "admin" });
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

  const leads =
    staff.role === "admin"
      ? db
          .prepare(
            "SELECT id, cinema, city, name, phone, email, status, notes, created_at FROM cinema_leads ORDER BY created_at DESC LIMIT 50"
          )
          .all()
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
          .prepare("SELECT id, email, name, role, cinema_id, created_at FROM staff ORDER BY created_at DESC")
          .all()
          .map((u) => ({
            id: Number(u.id),
            email: String(u.email),
            name: String(u.name),
            role: String(u.role),
            cinemaId: u.cinema_id ? String(u.cinema_id) : null,
            createdAt: Number(u.created_at),
          }))
      : [];

  return {
    role: staff.role,
    cinema: { id: cinema.id, name: cinema.name, city: cinema.city },
    cinemas: list.map((c) => ({
      id: c.id,
      name: c.name,
      city: c.city,
      area: c.area,
      address: c.address,
      basePrice: c.basePrice,
      amenities: c.amenities,
      active: c.active !== false,
    })),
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
  if (staff.role !== "admin") return fail(403, "Admin access required.");
  const title = typeof input.title === "string" ? input.title.trim().slice(0, 120) : "";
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

  const id =
    typeof input.id === "string" && input.id.trim()
      ? slugifyId(input.id)
      : slugifyId(title);
  if (!id) return fail(400, "Invalid movie ID.");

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
  const featured = input.featured === true || input.featured === 1 ? 1 : 0;

  const db = getDb();
  const exists = getMovie(id);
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
       (id, title, genres, duration, rating, language, synopsis, status, gradient, poster_url, director, cast_list, tagline, trailer_note, featured, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'from-brand via-gold/50 to-ink', ?, ?, ?, ?, ?, ?, ?)`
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
    active?: unknown;
  }
) {
  if (staff.role !== "admin") return fail(403, "Admin access required.");
  const name = typeof input.name === "string" ? input.name.trim().slice(0, 100) : "";
  const city = typeof input.city === "string" ? input.city.trim().slice(0, 60) : "";
  const area = typeof input.area === "string" ? input.area.trim().slice(0, 60) : "";
  const address = typeof input.address === "string" ? input.address.trim().slice(0, 200) : "";
  const basePrice = Math.round(Number(input.basePrice));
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
  const id =
    typeof input.id === "string" && input.id.trim()
      ? slugifyId(input.id)
      : slugifyId(`${name}-${area}`);
  if (!id || !citySlug) return fail(400, "Invalid cinema or city name.");

  const active = input.active === false ? 0 : 1;

  tx((db) => {
    db.prepare("INSERT OR IGNORE INTO cities (slug, name, sort_order) VALUES (?, ?, 99)").run(
      citySlug,
      city
    );
    const exists = db.prepare("SELECT 1 FROM cinemas WHERE id = ?").get(id);
    if (exists) {
      db.prepare(
        `UPDATE cinemas SET name = ?, city = ?, city_slug = ?, area = ?, address = ?, amenities = ?, base_price = ?, active = ? WHERE id = ?`
      ).run(name, city, citySlug, area, address, JSON.stringify(amenities), basePrice, active, id);
    } else {
      db.prepare(
        `INSERT INTO cinemas (id, name, city, city_slug, area, address, amenities, base_price, gradient, halls_count, active, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'from-brand to-ink', 3, ?, ?)`
      ).run(id, name, city, citySlug, area, address, JSON.stringify(amenities), basePrice, active, Date.now());
    }
  });

  return { ok: true as const, cinema: getCinema(id) };
}

export function updateLeadStatus(staff: Staff, leadId: number, status: unknown, notes?: unknown) {
  if (staff.role !== "admin") return fail(403, "Admin access required.");
  const valid = ["new", "contacted", "onboarded", "archived"];
  if (typeof status !== "string" || !valid.includes(status)) {
    return fail(400, "Invalid lead status.");
  }
  const cleanNotes = typeof notes === "string" ? notes.trim().slice(0, 300) : null;
  const db = getDb();
  const existing = db.prepare("SELECT id FROM cinema_leads WHERE id = ?").get(leadId);
  if (!existing) return fail(404, "Lead not found.");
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
  if (staff.role !== "admin") return fail(403, "Admin access required.");
  const name = typeof input.name === "string" ? input.name.trim().slice(0, 80) : "";
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase().slice(0, 120) : "";
  const role = input.role === "admin" ? "admin" : input.role === "cinema" ? "cinema" : "";
  const cinemaId = typeof input.cinemaId === "string" ? input.cinemaId.trim() : "";
  const password = typeof input.password === "string" ? input.password : "";

  if (name.length < 2) return fail(400, "Enter staff member's name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(400, "Enter a valid email address.");
  if (!role) return fail(400, "Role must be admin or cinema.");
  if (role === "cinema" && !getCinema(cinemaId)) return fail(400, "Select a valid cinema.");
  if (password.length < 8) return fail(400, "Password must be at least 8 characters.");

  const db = getDb();
  const hash = hashPassword(password);
  db.prepare(
    `INSERT INTO staff (email, name, password_hash, role, cinema_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(email) DO UPDATE SET name = excluded.name, password_hash = excluded.password_hash,
       role = excluded.role, cinema_id = excluded.cinema_id`
  ).run(email, name, hash, role, role === "cinema" ? cinemaId : null, Date.now());

  return { ok: true as const };
}

export function deleteStaffUser(staff: Staff, targetId: number) {
  if (staff.role !== "admin") return fail(403, "Admin access required.");
  if (staff.id === targetId) return fail(400, "You cannot remove your own active account.");
  tx((db) => {
    db.prepare("DELETE FROM staff_sessions WHERE staff_id = ?").run(targetId);
    db.prepare("DELETE FROM staff WHERE id = ?").run(targetId);
  });
  return { ok: true as const };
}

export function togglePromoStatus(staff: Staff, code: string, active: boolean) {
  if (staff.role !== "admin") return fail(403, "Admin access required.");
  const normalized = code.trim().toUpperCase();
  const row = getDb().prepare("SELECT code FROM promo_codes WHERE code = ?").get(normalized);
  if (!row) return fail(404, "Promo code not found.");
  getDb().prepare("UPDATE promo_codes SET active = ? WHERE code = ?").run(active ? 1 : 0, normalized);
  return { ok: true as const };
}
