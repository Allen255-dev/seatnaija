import { ReactNode } from "react";
import { Cinema, Movie, Showtime } from "@/types";
import { formatNaira } from "@/utils/formatNaira";
import Poster from "@/components/movies/Poster";

export default function BookingSummary({
  movie,
  cinema,
  showtime,
  dateText,
  seats,
  subtotal,
  fee = 0,
  discount = 0,
  promoCode,
  children,
}: {
  movie: Movie;
  cinema: Cinema;
  showtime: Showtime;
  dateText: string;
  seats: string[];
  subtotal: number;
  fee?: number;
  discount?: number;
  promoCode?: string;
  children?: ReactNode;
}) {
  const finalTotal = Math.max(0, subtotal + fee - discount);
  return (
    <aside className="glass-strong rounded-2xl p-5">
      <div className="flex gap-4">
        <Poster movie={movie} size="sm" className="w-16 shrink-0 !rounded-xl" />
        <div className="min-w-0">
          <h3 className="font-display text-xl font-bold leading-tight">{movie.title}</h3>
          <p className="mt-1 text-sm text-white/55">
            {cinema.name}, {cinema.city}
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {[dateText, showtime.time, showtime.hall, showtime.format]
          .filter(Boolean)
          .map((t) => (
            <span
              key={t}
              className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-xs text-white/80"
            >
              {t}
            </span>
          ))}
      </div>

      <div className="mt-5 border-t border-white/10 pt-4 text-sm">
        <div className="flex justify-between gap-4">
          <span className="text-white/55">Seats</span>
          <span className="text-right font-medium">
            {seats.length ? [...seats].sort().join(", ") : "None selected"}
          </span>
        </div>
        <div className="mt-2 flex justify-between">
          <span className="text-white/55">Tickets ({seats.length})</span>
          <span>{formatNaira(subtotal)}</span>
        </div>
        {fee > 0 && (
          <div className="mt-2 flex justify-between">
            <span className="text-white/55">Service fee</span>
            <span>{formatNaira(fee)}</span>
          </div>
        )}
        {discount > 0 && (
          <div className="mt-2 flex justify-between text-emerald-300">
            <span>Promo{promoCode ? ` (${promoCode})` : ""}</span>
            <span>-{formatNaira(discount)}</span>
          </div>
        )}
        <div className="mt-4 flex items-baseline justify-between border-t border-white/10 pt-4">
          <span className="font-semibold">Total</span>
          <span className="font-display text-2xl font-bold text-gold">
            {formatNaira(finalTotal)}
          </span>
        </div>
      </div>
      {children && <div className="mt-5">{children}</div>}
    </aside>
  );
}
