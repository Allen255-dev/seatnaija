"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import TicketCard from "@/components/tickets/TicketCard";
import { useBooking } from "@/context/BookingContext";
import { Ticket } from "@/types";

type ApiTicket = Ticket & { status: string };

export default function TicketPage() {
  const { ref } = useParams<{ ref: string }>();
  const { addTicketRef } = useBooking();
  const [ticket, setTicket] = useState<ApiTicket | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "missing">("loading");
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let off = false;
    fetch(`/api/bookings/${encodeURIComponent(ref)}`, { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw new Error("missing");
        const d = await r.json();
        if (off) return;
        setUrl(window.location.href);
        if (d.ticket.status !== "paid") {
          setState("missing");
          return;
        }
        setTicket(d.ticket);
        setState("ok");
        addTicketRef(d.ticket.ref);
      })
      .catch(() => {
        if (!off) setState("missing");
      });
    return () => {
      off = true;
    };
  }, [ref, addTicketRef]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  if (state === "loading") {
    return <p className="px-4 py-24 text-center text-white/60">Loading your ticket...</p>;
  }

  if (state === "missing" || !ticket) {
    return (
      <div className="mx-auto max-w-md px-4 py-24">
        <div className="glass rounded-2xl p-8 text-center">
          <h1 className="text-2xl font-bold">Ticket not found</h1>
          <p className="mt-2 text-white/60">
            Check the link, or find your ticket using your email and phone number.
          </p>
          <Link href="/find-ticket" className="btn-primary mt-6">
            Find my ticket
          </Link>
        </div>
      </div>
    );
  }

  const wa = `https://wa.me/?text=${encodeURIComponent(
    `My SeatNaija ticket for ${ticket.movieTitle}: ${url}`
  )}`;

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-4xl font-bold">Your ticket is ready</h1>
      <p className="mt-1 text-white/60">
        Show the QR code at the cinema entrance. Save this page or share the link so you
        never lose it.
      </p>

      <div className="mt-8">
        <TicketCard ticket={ticket} />
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <button onClick={copy} className="btn-primary btn-sm">
          {copied ? "Link copied" : "Copy ticket link"}
        </button>
        <a href={wa} target="_blank" rel="noreferrer" className="chip">
          Share on WhatsApp
        </a>
        <Link href="/movies" className="chip">
          Book another movie
        </Link>
      </div>

      <p className="mt-6 text-sm text-white/50">
        Anyone with this link can see your ticket, so share it only with people coming with
        you.
      </p>
    </div>
  );
}
