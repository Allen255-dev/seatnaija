import Link from "next/link";
import { Cinema } from "@/types";
import { glowFor } from "@/lib/glow";
import { formatNaira } from "@/utils/formatNaira";

export default function CinemaCard({ cinema }: { cinema: Cinema }) {
  return (
    <Link
      href={`/cinemas/${cinema.id}`}
      className="glass glass-hover group block overflow-hidden rounded-2xl"
    >
      <div className="relative h-24" style={glowFor(cinema.id)}>
        <p className="font-display absolute bottom-3 left-4 text-2xl font-bold">
          {cinema.area}
        </p>
      </div>
      <div className="p-5">
        <h3 className="font-bold">{cinema.name}</h3>
        <p className="mt-0.5 text-sm text-white/55">{cinema.city}</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {cinema.amenities.map((a) => (
            <span
              key={a}
              className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-xs text-white/70"
            >
              {a}
            </span>
          ))}
        </div>
        <p className="mt-4 text-sm text-white/55">
          Tickets from{" "}
          <span className="font-bold text-gold">{formatNaira(cinema.basePrice)}</span>
        </p>
      </div>
    </Link>
  );
}
