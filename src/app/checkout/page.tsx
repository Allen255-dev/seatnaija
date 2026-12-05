"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useBooking } from "@/context/BookingContext";
import { useShowDate } from "@/hooks/useShowDate";
import { getCinema, getMovie, getShowtime } from "@/lib/api";
import { seatPrice } from "@/lib/seats";
import { formatShowDate } from "@/utils/dates";
import BookingSummary from "@/components/booking/BookingSummary";

const FEE_PER_TICKET = 150;

const methods = [
  { key: "transfer", label: "Bank transfer", note: "Pay from any Nigerian bank app" },
  { key: "card", label: "Card", note: "Verve, Mastercard, Visa" },
  { key: "ussd", label: "USSD", note: "Dial a code, no data needed" },
] as const;

export default function CheckoutPage() {
  const router = useRouter();
  const { hydrated, booking, addTicket, clearBooking } = useBooking();
  const [secondsLeft, setSecondsLeft] = useState(600);
  const [method, setMethod] = useState<(typeof methods)[number]["key"]>("transfer");
  const [form, setForm] = useState({ name: "", email: "", phone: "" });
  const [paying, setPaying] = useState(false);

  const showtime = booking ? getShowtime(booking.showtimeId) : undefined;
  const movie = showtime ? getMovie(showtime.movieId) : undefined;
  const cinema = showtime ? getCinema(showtime.cinemaId) : undefined;
  const dateText = useShowDate(showtime?.day ?? 0);

  useEffect(() => {
    const id = setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearInterval(id);
  }, []);

  if (!hydrated) {
    return <p className="px-4 py-24 text-center text-white/60">Loading...</p>;
  }

  if (!booking || !showtime || !movie || !cinema) {
    return (
      <div className="mx-auto max-w-md px-4 py-24">
        <div className="glass rounded-2xl p-8 text-center">
          <p className="text-white/80">You have not selected any seats yet.</p>
          <Link href="/movies" className="btn-primary mt-5">
            Browse movies
          </Link>
        </div>
      </div>
    );
  }

  if (secondsLeft <= 0) {
    return (
      <div className="mx-auto max-w-md px-4 py-24">
        <div className="glass rounded-2xl p-8 text-center">
          <p className="text-white/80">Your seat hold expired.</p>
          <Link href={`/booking/${showtime.id}`} className="btn-primary mt-5">
            Choose seats again
          </Link>
        </div>
      </div>
    );
  }

  const subtotal = booking.seats.reduce((sum, s) => sum + seatPrice(showtime.price, s), 0);
  const fee = booking.seats.length * FEE_PER_TICKET;
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  function handlePay(e: React.FormEvent) {
    e.preventDefault();
    if (!booking || !showtime || !movie || !cinema) return;
    setPaying(true);
    // Simulated payment. Paystack / Flutterwave goes here later.
    setTimeout(() => {
      const ref =
        "SN-" +
        Date.now().toString(36).toUpperCase() +
        Math.random().toString(36).slice(2, 5).toUpperCase();
      addTicket({
        ref,
        movieTitle: movie.title,
        cinemaName: cinema.name,
        city: cinema.city,
        hall: showtime.hall,
        format: showtime.format,
        dateLabel: formatShowDate(showtime.day),
        time: showtime.time,
        seats: [...booking.seats].sort(),
        total: subtotal + fee,
        name: form.name,
        email: form.email,
        purchasedAt: new Date().toISOString(),
      });
      clearBooking();
      router.push("/tickets");
    }, 1500);
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 lg:grid-cols-[1fr_350px]">
      <form onSubmit={handlePay} className="glass rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-extrabold tracking-tight">Checkout</h1>
          <span className="rounded-full border border-gold/40 bg-gold/10 px-3 py-1 text-sm font-semibold text-gold">
            Seats held for {mm}:{ss}
          </span>
        </div>

        <h2 className="mb-3 mt-8 font-bold">Your details</h2>
        <div className="space-y-3">
          <input
            required
            className="field"
            placeholder="Full name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <input
            required
            type="email"
            className="field"
            placeholder="Email (your ticket is sent here)"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <input
            required
            type="tel"
            className="field"
            placeholder="Phone number, for example 0803 000 0000"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
        </div>

        <h2 className="mb-3 mt-8 font-bold">Payment method</h2>
        <div className="space-y-2">
          {methods.map((m) => (
            <label
              key={m.key}
              className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition ${
                method === m.key
                  ? "border-brand bg-brand/10"
                  : "border-white/15 bg-white/5 hover:bg-white/10"
              }`}
            >
              <input
                type="radio"
                name="method"
                className="accent-[#25f08c]"
                checked={method === m.key}
                onChange={() => setMethod(m.key)}
              />
              <div>
                <div className="font-semibold">{m.label}</div>
                <div className="text-xs text-white/60">{m.note}</div>
              </div>
            </label>
          ))}
        </div>
        <p className="mt-3 text-xs text-white/50">
          Demo mode: no real payment is taken. Paystack or Flutterwave will be connected later.
        </p>

        <button type="submit" disabled={paying} className="btn-primary mt-6 w-full">
          {paying ? "Processing payment..." : "Pay now"}
        </button>
      </form>

      <div className="lg:sticky lg:top-28 lg:self-start">
        <BookingSummary
          movie={movie}
          cinema={cinema}
          showtime={showtime}
          dateText={dateText}
          seats={booking.seats}
          subtotal={subtotal}
          fee={fee}
        />
        <Link
          href={`/booking/${showtime.id}`}
          className="mt-3 block text-center text-sm text-white/60 hover:text-white"
        >
          Change seats
        </Link>
      </div>
    </div>
  );
}
