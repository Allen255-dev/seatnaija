"use client";

import { QRCodeSVG } from "qrcode.react";
import { Ticket } from "@/types";
import { formatNaira } from "@/utils/formatNaira";

export default function TicketCard({ ticket }: { ticket: Ticket }) {
  return (
    <div className="glass-strong overflow-hidden rounded-2xl sm:flex">
      <div className="flex-1 p-6">
        <span className="rounded-full bg-brand/20 px-3 py-0.5 text-xs font-semibold text-brand">
          Paid
        </span>
        <h3 className="mt-3 text-2xl font-extrabold">{ticket.movieTitle}</h3>
        <p className="text-sm text-white/60">
          {ticket.cinemaName}, {ticket.city}
        </p>

        <dl className="mt-5 grid grid-cols-2 gap-4 text-sm">
          <Item label="Date" value={ticket.dateLabel} />
          <Item label="Time" value={ticket.time} />
          <Item label="Hall" value={`${ticket.hall}, ${ticket.format}`} />
          <Item label="Seats" value={ticket.seats.join(", ")} />
          <Item label="Paid" value={formatNaira(ticket.total)} gold />
          <Item label="Booked by" value={ticket.name} />
        </dl>
      </div>

      <div className="flex flex-col items-center justify-center border-t border-dashed border-white/25 bg-black/20 p-6 sm:border-l sm:border-t-0">
        <div className="rounded-xl bg-white p-2.5">
          <QRCodeSVG value={ticket.ref} size={120} />
        </div>
        <p className="mt-3 font-mono text-xs text-white/60">{ticket.ref}</p>
      </div>
    </div>
  );
}

function Item({ label, value, gold }: { label: string; value: string; gold?: boolean }) {
  return (
    <div>
      <dt className="text-white/50">{label}</dt>
      <dd className={`truncate font-semibold ${gold ? "text-gold" : ""}`}>{value}</dd>
    </div>
  );
}
