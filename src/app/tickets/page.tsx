"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useBooking } from "@/context/BookingContext";
import TicketCard from "@/components/tickets/TicketCard";
import { Ticket } from "@/types";

type ApiTicket = Ticket & { status: string };

export default function TicketsPage() {
  const { hydrated, ticketRefs } = useBooking();
  const [tickets, setTickets] = useState<ApiTicket[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!hydrated || ticketRefs.length === 0) return;
    let cancelled = false;
    fetch(`/api/bookings?refs=${ticketRefs.join(",")}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        const paid = ((d.tickets ?? []) as ApiTicket[]).filter((t) => t.status === "paid");
        setTickets(paid);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [hydrated, ticketRefs]);

  const displayTickets = hydrated && ticketRefs.length === 0 ? [] : tickets;

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-4xl font-extrabold tracking-tight">My tickets</h1>
      <p className="mt-1 text-white/60">Show the QR code at the cinema entrance.</p>

      {error ? (
        <p className="mt-8 rounded-xl border border-gold/40 bg-gold/10 p-4 text-sm text-gold">
          Could not load your tickets. Check your connection and refresh the page.
        </p>
      ) : displayTickets === null ? (
        <p className="mt-8 text-white/60">Loading your tickets...</p>
      ) : displayTickets.length === 0 ? (
        <div className="glass mt-8 rounded-2xl p-10 text-center">
          <p className="text-white/80">You have no tickets yet.</p>
          <Link href="/movies" className="btn-primary mt-5">
            Book a movie
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-5">
          {displayTickets.map((t) => (
            <TicketCard key={t.ref} ticket={t} />
          ))}
        </div>
      )}
    </div>
  );
}
