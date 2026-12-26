"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { portalFetch } from "@/lib/portalClient";
import { formatNaira } from "@/utils/formatNaira";
import { displayTicketPrice } from "@/lib/pricing";
import { ROWS, SEATS_PER_ROW } from "@/lib/seats";

type ShowtimeRow = {
  id: string;
  movie: string;
  dateLabel: string;
  time: string;
  hall: string;
  format?: string;
  price: number;
  sold: number;
  active: boolean;
};

type CinemaItem = { id: string; name: string };

const ALL_SEATS = ROWS.flatMap((r) =>
  Array.from({ length: SEATS_PER_ROW }, (_, i) => `${r}${i + 1}`)
);

export default function BoxOfficePage() {
  const [cinemas, setCinemas] = useState<CinemaItem[]>([]);
  const [cinemaId, setCinemaId] = useState("");
  const [showtimes, setShowtimes] = useState<ShowtimeRow[]>([]);
  const [selectedShowtime, setSelectedShowtime] = useState<string>("");
  const [unavailable, setUnavailable] = useState<Set<string>>(new Set());
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [guestName, setGuestName] = useState("Walk-up Guest");
  const [guestPhone, setGuestPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "pos" | "transfer">("cash");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [issuedRef, setIssuedRef] = useState<string | null>(null);

  const loadOverview = useCallback(async (cid?: string) => {
    try {
      const qs = cid ? `?cinema=${encodeURIComponent(cid)}&day=all` : "?day=all";
      const r = await portalFetch(`/api/portal/overview${qs}`);
      const d = await r.json();
      if (!r.ok) return;
      setCinemas(d.cinemas ?? []);
      if (d.cinema?.id) setCinemaId(d.cinema.id);
      const list = ((d.shows ?? []) as ShowtimeRow[]).filter((s) => s.active);
      setShowtimes(list);
      setSelectedShowtime((cur) => (list.some((s) => s.id === cur) ? cur : list[0]?.id ?? ""));
    } catch {}
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadOverview();
    }, 0);
    return () => clearTimeout(t);
  }, [loadOverview]);

  const loadSeats = useCallback(async (showtimeId: string) => {
    if (!showtimeId) return;
    try {
      const res = await fetch(`/api/showtimes/${encodeURIComponent(showtimeId)}/seats`, {
        cache: "no-store",
      });
      const data = await res.json();
      setUnavailable(new Set(data.unavailable ?? []));
      setSelectedSeats([]);
    } catch {}
  }, []);

  useEffect(() => {
    if (!selectedShowtime) return;
    const t = setTimeout(() => {
      void loadSeats(selectedShowtime);
    }, 0);
    return () => clearTimeout(t);
  }, [selectedShowtime, loadSeats]);

  const activeShowtime = showtimes.find((s) => s.id === selectedShowtime);
  const unitPrice = activeShowtime ? displayTicketPrice(activeShowtime.price) : 0;
  const total = unitPrice * selectedSeats.length;

  function toggleSeat(seat: string) {
    if (unavailable.has(seat)) return;
    setSelectedSeats((prev) =>
      prev.includes(seat) ? prev.filter((s) => s !== seat) : [...prev, seat]
    );
  }

  async function issueTicket(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedShowtime || selectedSeats.length === 0) return;
    setError("");
    setIssuedRef(null);
    setBusy(true);
    try {
      const sessionId = `boxoffice-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      const holdRes = await fetch("/api/holds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          showtimeId: selectedShowtime,
          sessionId,
          seats: selectedSeats,
        }),
      });
      const holdData = await holdRes.json();
      if (!holdRes.ok) throw new Error(holdData.error ?? "Could not hold selected seats.");

      const bookRes = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          showtimeId: selectedShowtime,
          sessionId,
          name: guestName.trim() || "Walk-up Guest",
          email: "boxoffice@seatnaija.ng",
          phone: guestPhone.trim() || "08000000000",
          paymentMethod,
        }),
      });
      const bookData = await bookRes.json();
      if (!bookRes.ok) throw new Error(bookData.error ?? "Could not create ticket.");

      const payRes = await fetch(`/api/bookings/${encodeURIComponent(bookData.ref)}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, paymentMethod }),
      });
      const payData = await payRes.json();
      if (!payRes.ok) throw new Error(payData.error ?? "Could not confirm payment.");

      setIssuedRef(bookData.ref);
      setSelectedSeats([]);
      await loadSeats(selectedShowtime);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not issue ticket.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="glass rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold">Standing table (Box Office)</h1>
            <p className="mt-1 text-sm text-white/60">
              Sell walk-up tickets directly at the cinema counter and generate an instant QR ticket.
            </p>
          </div>
          {cinemas.length > 1 && (
            <select
              className="field w-auto"
              value={cinemaId}
              onChange={(e) => void loadOverview(e.target.value)}
            >
              {cinemas.map((c) => (
                <option key={c.id} value={c.id} className="bg-ink text-white">
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="mt-5">
          <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-white/50">
            Select showtime
          </label>
          {showtimes.length === 0 ? (
            <p className="rounded-xl border border-white/10 bg-white/5 p-3 text-sm text-white/60">
              No active showtimes scheduled yet.{" "}
              <Link href="/portal/schedule" className="text-gold underline">
                Add a showtime first
              </Link>
              .
            </p>
          ) : (
            <select
              className="field"
              value={selectedShowtime}
              onChange={(e) => setSelectedShowtime(e.target.value)}
            >
              {showtimes.map((s) => (
                <option key={s.id} value={s.id} className="bg-ink text-white">
                  {s.movie} — {s.dateLabel} · {s.time} ({s.hall}) · {formatNaira(displayTicketPrice(s.price))}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="mt-6">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/50">
            Pick seats ({selectedSeats.length} selected)
          </p>
          <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-12">
            {ALL_SEATS.map((seat) => {
              const taken = unavailable.has(seat);
              const active = selectedSeats.includes(seat);
              return (
                <button
                  key={seat}
                  type="button"
                  disabled={taken}
                  onClick={() => toggleSeat(seat)}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                    taken
                      ? "cursor-not-allowed bg-white/5 text-white/20"
                      : active
                      ? "bg-gold text-ink"
                      : "bg-white/10 text-white/80 hover:bg-white/20"
                  }`}
                >
                  {seat}
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={issueTicket} className="mt-6 grid gap-3 sm:grid-cols-3">
          <input
            className="field"
            placeholder="Guest name"
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
          />
          <input
            className="field"
            placeholder="Phone (optional)"
            value={guestPhone}
            onChange={(e) => setGuestPhone(e.target.value)}
          />
          <select
            className="field"
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value as "cash" | "pos" | "transfer")}
          >
            <option value="cash" className="bg-ink text-white">Cash</option>
            <option value="pos" className="bg-ink text-white">POS Card</option>
            <option value="transfer" className="bg-ink text-white">Bank Transfer</option>
          </select>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 sm:col-span-3">
            <p className="text-sm text-white/70">
              Total: <span className="font-display text-xl font-bold text-gold">{formatNaira(total)}</span>
            </p>
            <button
              type="submit"
              disabled={busy || selectedSeats.length === 0 || !selectedShowtime}
              className="btn-primary"
            >
              {busy ? "Issuing ticket..." : "Issue paid ticket"}
            </button>
          </div>
        </form>

        {error && (
          <p className="mt-4 rounded-xl border border-gold/40 bg-gold/10 p-3 text-sm text-gold">
            {error}
          </p>
        )}

        {issuedRef && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-4">
            <div>
              <p className="font-semibold text-emerald-300">Ticket issued: {issuedRef}</p>
              <p className="text-xs text-white/70">Ready for door scanning or printing.</p>
            </div>
            <Link href={`/t/${issuedRef}`} target="_blank" className="btn-ghost text-xs">
              Open QR ticket
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
