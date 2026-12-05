"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Cinema, Movie, Showtime } from "@/types";
import { MAX_SEATS, getTakenSeats, seatPrice } from "@/lib/seats";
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
  const takenSeats = useMemo(() => getTakenSeats(showtime.id), [showtime.id]);
  const [selected, setSelected] = useState<string[]>([]);

  const subtotal = selected.reduce((sum, s) => sum + seatPrice(showtime.price, s), 0);

  function toggle(id: string) {
    setSelected((cur) =>
      cur.includes(id)
        ? cur.filter((s) => s !== id)
        : cur.length >= MAX_SEATS
        ? cur
        : [...cur, id]
    );
  }

  function next() {
    startBooking(showtime.id, selected);
    router.push("/checkout");
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 lg:grid-cols-[1fr_350px]">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Choose your seats</h1>
        <p className="mb-6 mt-1 text-sm text-white/60">
          Pick up to {MAX_SEATS} seats. VIP rows cost more.
        </p>
        <SeatMap takenSeats={takenSeats} selected={selected} onToggle={toggle} />
      </div>

      <div className="lg:sticky lg:top-28 lg:self-start">
        <BookingSummary
          movie={movie}
          cinema={cinema}
          showtime={showtime}
          dateText={dateText}
          seats={selected}
          subtotal={subtotal}
        >
          <button disabled={selected.length === 0} onClick={next} className="btn-primary w-full">
            Continue to payment
          </button>
        </BookingSummary>
      </div>
    </div>
  );
}
