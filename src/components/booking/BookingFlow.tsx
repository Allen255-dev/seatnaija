"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Cinema, Movie, Showtime } from "@/types";
import { MAX_SEATS, getTakenSeats } from "@/lib/seats";
import { priceSeats } from "@/lib/pricing";
import { getSessionId } from "@/lib/session";
import { useBooking } from "@/context/BookingContext";
import { useShowDate } from "@/hooks/useShowDate";
import SeatMap from "./SeatMap";
import BookingSummary from "./BookingSummary";

export default function BookingFlow({
  movie,
  cinema,
  showtime,
}: {
  movie: Movie;
  cinema: Cinema;
  showtime: Showtime;
}) {
  const router = useRouter();
  const { startBooking } = useBooking();
  const dateText = useShowDate(showtime.day);
  const [unavailable, setUnavailable] = useState<Set<string>>(() => getTakenSeats(showtime.id));
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const restored = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/showtimes/${encodeURIComponent(showtime.id)}/seats?session=${getSessionId()}`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const data = (await res.json()) as { unavailable: string[]; mine: string[] };
      setUnavailable(new Set(data.unavailable));
      if (!restored.current) {
        restored.current = true;
        setSelected(data.mine);
      } else {
        setSelected((cur) => cur.filter((s) => !data.unavailable.includes(s)));
      }
    } catch {}
  }, [showtime.id]);

  useEffect(() => {
    const init = setTimeout(() => {
      void refresh();
    }, 0);
    const t = setInterval(refresh, 8000);
    return () => {
      clearTimeout(init);
      clearInterval(t);
    };
  }, [refresh]);

  const { subtotal, fee } = priceSeats(showtime.price, selected);

  function toggle(id: string) {
    setError("");
    setSelected((cur) =>
      cur.includes(id)
        ? cur.filter((s) => s !== id)
        : cur.length >= MAX_SEATS
        ? cur
        : [...cur, id]
    );
  }

  async function next() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/holds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          showtimeId: showtime.id,
          sessionId: getSessionId(),
          seats: selected,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not hold your seats. Please try again.");
        if (Array.isArray(data.conflicts)) {
          setSelected((cur) => cur.filter((s) => !data.conflicts.includes(s)));
        }
        refresh();
        setBusy(false);
        return;
      }
      startBooking(showtime.id, selected, data.expiresAt);
      router.push("/checkout");
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 lg:grid-cols-[1fr_350px]">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Choose your seats</h1>
        <p className="mb-6 mt-1 text-sm text-white/60">
          Pick up to {MAX_SEATS} seats. Your seats are held for 10 minutes once you continue.
        </p>
        <SeatMap takenSeats={unavailable} selected={selected} onToggle={toggle} />
      </div>

      <div className="lg:sticky lg:top-28 lg:self-start">
        <BookingSummary
          movie={movie}
          cinema={cinema}
          showtime={showtime}
          dateText={dateText}
          seats={selected}
          subtotal={subtotal}
          fee={fee}
        >
          {error && (
            <p className="mb-3 rounded-xl border border-gold/40 bg-gold/10 p-3 text-sm text-gold">
              {error}
            </p>
          )}
          <button
            disabled={selected.length === 0 || busy}
            onClick={next}
            className="btn-primary w-full"
          >
            {busy ? "Holding your seats..." : "Continue to payment"}
          </button>
        </BookingSummary>
      </div>
    </div>
  );
}
