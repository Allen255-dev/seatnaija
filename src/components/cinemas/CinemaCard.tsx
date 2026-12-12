import Link from "next/link";
import { Cinema } from "@/types";
import { glowFor } from "@/lib/glow";
import { formatNaira } from "@/utils/formatNaira";

export default function CinemaCard({
  cinema,
  stats,
}: {
  cinema: Cinema;
  stats?: { todayShows: number; moviesCount: number };
}) {
  return (
    <Link
      href={`/cinemas/${cinema.id}`}
      className="glass glass-hover group block overflow-hidden rounded-2xl"
    >
      <div className="relative h-28" style={glowFor(cinema.id)}>
        <span className="glass absolute right-3 top-3 rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white/85">
          {cinema.city}
        </span>
        <p className="font-display absolute bottom-3 left-4 text-2xl font-bold">
          {cinema.area}
        </p>
      </div>
      <div className="p-5">
        <h3 className="font-display text-lg font-bold transition group-hover:text-brand">
          {cinema.name}
        </h3>
        <p className="mt-0.5 truncate text-sm text-white/55">{cinema.address}</p>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {cinema.amenities.map((a) => (
            <span
              key={a}
              className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-xs text-white/75"
            >
              {a}
            </span>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-sm">
          <span className="text-white/55">
            From <span className="font-bold text-gold">{formatNaira(cinema.basePrice)}</span>
          </span>
          {stats && (
            <span className="text-xs font-medium text-brand/90">
              {stats.todayShows} shows today
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
