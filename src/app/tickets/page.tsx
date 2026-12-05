"use client";

import Link from "next/link";
import { useBooking } from "@/context/BookingContext";
import TicketCard from "@/components/tickets/TicketCard";

export default function TicketsPage() {
  const { hydrated, tickets } = useBooking();

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-4xl font-extrabold tracking-tight">My tickets</h1>
      <p className="mt-1 text-white/60">Show the QR code at the cinema entrance.</p>

      {!hydrated ? null : tickets.length === 0 ? (
        <div className="glass mt-8 rounded-2xl p-10 text-center">
          <p className="text-white/80">You have no tickets yet.</p>
          <Link href="/movies" className="btn-primary mt-5">
            Book a movie
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-5">
          {tickets.map((t) => (
            <TicketCard key={t.ref} ticket={t} />
          ))}
        </div>
      )}
    </div>
  );
}
