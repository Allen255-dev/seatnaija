"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useBooking } from "@/context/BookingContext";
import { useShowDate } from "@/hooks/useShowDate";
import { getCinema, getMovie, getShowtime } from "@/lib/api";
import { priceSeats } from "@/lib/pricing";
import { getSessionId } from "@/lib/session";
import { formatNaira } from "@/utils/formatNaira";
import BookingSummary from "@/components/booking/BookingSummary";

export default function CheckoutPage() {
  const router = useRouter();
  const { hydrated, booking, addTicketRef, clearBooking } = useBooking();
  const [now, setNow] = useState(() => Date.now());
  const [mode, setMode] = useState<"demo" | "paystack" | null>(null);
  const [form, setForm] = useState({ name: "", email: "", phone: "" });
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");

  const showtime = booking ? getShowtime(booking.showtimeId) : undefined;
  const movie = showtime ? getMovie(showtime.movieId) : undefined;
  const cinema = showtime ? getCinema(showtime.cinemaId) : undefined;
  const dateText = useShowDate(showtime?.day ?? 0);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    fetch("/api/payments/config", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setMode(d.mode))
      .catch(() => {});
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

  const secondsLeft = Math.max(0, Math.floor(((booking.expiresAt ?? 0) - now) / 1000));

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

  const { subtotal, fee, total } = priceSeats(showtime.price, booking.seats);
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  async function handlePay(e: React.FormEvent) {
    e.preventDefault();
    if (!booking) return;
    setError("");
    setPaying(true);
    try {
      const sessionId = getSessionId();
      const post = (url: string, body: unknown) =>
        fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });

      const created = await post("/api/bookings", {
        showtimeId: booking.showtimeId,
        sessionId,
        ...form,
      });
      const booked = await created.json();
      if (!created.ok) throw new Error(booked.error ?? "Could not create your booking.");

      const init = await post("/api/payments/initialize", { ref: booked.ref, sessionId });
      const started = await init.json();
      if (!init.ok) throw new Error(started.error ?? "Could not start the payment.");

      if (started.mode === "paystack") {
        if (started.alreadyPaid) {
          addTicketRef(booked.ref);
          clearBooking();
          router.push(`/t/${booked.ref}`);
          return;
        }
        window.location.href = started.authorizationUrl;
        return; // the page leaves for Paystack
      }

      // Demo payment (no keys set)
      await new Promise((r) => setTimeout(r, 1200));
      const paid = await post(`/api/bookings/${booked.ref}/pay`, { sessionId });
      const result = await paid.json();
      if (!paid.ok) throw new Error(result.error ?? "Payment failed. Please try again.");

      addTicketRef(booked.ref);
      clearBooking();
      router.push(`/t/${booked.ref}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      setPaying(false);
    }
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
            placeholder="Email address"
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

        <h2 className="mb-3 mt-8 font-bold">Payment</h2>
        <div className="rounded-xl border border-white/10 bg-white/5 p-4">
          <p className="text-sm text-white/80">
            {mode === "paystack"
              ? "You will finish paying on Paystack's secure page. Choose card, bank transfer or USSD there."
              : "Pay with card, bank transfer or USSD."}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {["Card", "Bank transfer", "USSD"].map((m) => (
              <span key={m} className="chip !cursor-default">
                {m}
              </span>
            ))}
          </div>
        </div>
        <p className="mt-3 text-xs text-white/50">
          No account needed. You get a ticket link and QR code right after paying.
          {mode === "demo" && " Demo mode: no real payment is taken."}
        </p>

        {error && (
          <p className="mt-4 rounded-xl border border-gold/40 bg-gold/10 p-3 text-sm text-gold">
            {error}
          </p>
        )}

        <button type="submit" disabled={paying || mode === null} className="btn-primary mt-6 w-full">
          {paying ? "Processing payment..." : `Pay ${formatNaira(total)}`}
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
