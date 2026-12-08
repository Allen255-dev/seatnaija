export const ROWS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];
export const SEATS_PER_ROW = 12;
export const VIP_ROWS = ["I", "J"];
export const MAX_SEATS = 8;
export const HALL_CAPACITY = ROWS.length * SEATS_PER_ROW;

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

/** Deterministic initial box-office occupancy used only when seeding sample showtimes. */
export function getTakenSeats(showtimeId: string): Set<string> {
  const taken = new Set<string>();
  for (const row of ROWS) {
    for (let n = 1; n <= SEATS_PER_ROW; n++) {
      const id = `${row}${n}`;
      if (hash(showtimeId + id) % 100 < 28) taken.add(id);
    }
  }
  return taken;
}

export function isVipSeat(seatId: string): boolean {
  return VIP_ROWS.includes(seatId.charAt(0));
}

export function seatPrice(base: number, seatId: string): number {
  return isVipSeat(seatId) ? Math.round((base * 1.6) / 100) * 100 : base;
}

export function sortSeats(seats: string[]): string[] {
  return [...seats].sort(
    (a, b) => a.charAt(0).localeCompare(b.charAt(0)) || Number(a.slice(1)) - Number(b.slice(1))
  );
}
