import { getDb, tx } from "./db";
import { getMovie, getShowtime, getShowtimesForCinema } from "./api";
import { cinemas } from "@/data/cinemas";
import { ROWS, SEATS_PER_ROW } from "./seats";
import { formatShowDate } from "@/utils/dates";
import type { Staff } from "./staffAuth";

export const CAPACITY = ROWS.length * SEATS_PER_ROW;

export function allowedCinemas(staff: Staff) {
  return staff.role === "admin" ? cinemas : cinemas.filter((c) => c.id === staff.cinemaId);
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
export function getOverview(staff: Staff, requestedCinemaId?: string | null) {
  const list = allowedCinemas(staff);
  const cinema = list.find((c) => c.id === requestedCinemaId) ?? list[0];
  if (!cinema) return null;

  const db = getDb();
  const prefix = `${cinema.id}__`;
  const paid = db
    .prepare(
      "SELECT seats, subtotal, checked_in_at FROM bookings WHERE status = 'paid' AND substr(showtime_id, 1, ?) = ?"
    )
    .all(prefix.length, prefix);

  let tickets = 0;
  let sales = 0;
  let checkedIn = 0;
  for (const r of paid) {
    const n = seatList(r.seats).length;
    tickets += n;
    sales += Number(r.subtotal);
    if (r.checked_in_at) checkedIn += n;
  }

  const shows = getShowtimesForCinema(cinema.id)
    .filter((s) => s.day === 0)
    .sort((a, b) => a.time.localeCompare(b.time))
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
      return {
        id: s.id,
        movie: getMovie(s.movieId)?.title ?? "Unknown movie",
        time: s.time,
        hall: s.hall,
        format: s.format,
        sold,
        checkedIn: inside,
        capacity: CAPACITY,
      };
    });

  const leads =
    staff.role === "admin"
      ? db
          .prepare(
            "SELECT cinema, city, name, phone, email, created_at FROM cinema_leads ORDER BY created_at DESC LIMIT 50"
          )
          .all()
      : [];

  return {
    role: staff.role,
    cinema: { id: cinema.id, name: cinema.name, city: cinema.city },
    cinemas: list.map((c) => ({ id: c.id, name: c.name, city: c.city })),
    totals: { tickets, sales, checkedIn },
    shows,
    leads,
  };
}

// ---------- Guest list ----------
export function getGuests(staff: Staff, showtimeId: string) {
  const showtime = getShowtime(showtimeId);
  if (!showtime || !canAccess(staff, showtime.cinemaId)) return null;

  const rows = getDb()
    .prepare(
      "SELECT ref, name, phone, seats, checked_in_at FROM bookings WHERE status = 'paid' AND showtime_id = ? ORDER BY name"
    )
    .all(showtimeId);

  return {
    show: {
      movie: getMovie(showtime.movieId)?.title ?? "Unknown movie",
      time: showtime.time,
      hall: showtime.hall,
      format: showtime.format,
      capacity: CAPACITY,
    },
    guests: rows.map((r) => ({
      ref: String(r.ref),
      name: String(r.name),
      phone: String(r.phone),
      seats: seatList(r.seats),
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

export function checkIn(staff: Staff, code: string, force: boolean) {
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
    if (!showtime || !canAccess(staff, showtime.cinemaId)) {
      return { result: "wrong_cinema" as CheckResult, info };
    }

    if (b.checked_in_at) {
      return {
        result: "already_used" as CheckResult,
        info,
        checkedInAt: Number(b.checked_in_at),
      };
    }

    if (!force && String(b.date_label) !== formatShowDate(0)) {
      return { result: "wrong_day" as CheckResult, info };
    }

    db.prepare("UPDATE bookings SET checked_in_at = ? WHERE ref = ? AND checked_in_at IS NULL").run(
      Date.now(),
      ref
    );
    return { result: "valid" as CheckResult, info };
  });
}
