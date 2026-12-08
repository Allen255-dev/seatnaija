export const NIGERIA_TZ = "Africa/Lagos";

/** Returns YYYY-MM-DD in Africa/Lagos timezone for today + offset days. */
export function lagosIsoDate(offset = 0): string {
  const now = new Date();
  const lagosDateStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: NIGERIA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const [y, m, d] = lagosDateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offset));
  return dt.toISOString().slice(0, 10);
}

/** Formats an ISO date YYYY-MM-DD (or day offset) in Nigerian English locale. */
export function formatIsoDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return dt.toLocaleDateString("en-NG", {
    timeZone: NIGERIA_TZ,
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

export function formatShowDate(offset: number): string {
  return formatIsoDate(lagosIsoDate(offset));
}

/** Returns day offset relative to Africa/Lagos today, or -1 if in the past. */
export function dayOffsetFromIso(isoDate: string): number {
  const today = lagosIsoDate(0);
  const t0 = Date.parse(`${today}T00:00:00Z`);
  const t1 = Date.parse(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(t0) || Number.isNaN(t1)) return 0;
  return Math.round((t1 - t0) / 86_400_000);
}

/** Converts "2026-12-06" + "19:30" into a readable label like "Today" / "Tomorrow" / "Tue, 8 Dec". */
export function friendlyDayName(isoDate: string): string {
  const diff = dayOffsetFromIso(isoDate);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  return formatIsoDate(isoDate);
}
