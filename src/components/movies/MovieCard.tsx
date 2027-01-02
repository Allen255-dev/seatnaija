import Link from "next/link";
import { Movie } from "@/types";
import { formatNaira } from "@/utils/formatNaira";
import { displayTicketPrice } from "@/lib/pricing";
import Poster from "./Poster";

export default function MovieCard({
  movie,
  minPrice,
}: {
  movie: Movie;
  minPrice?: number | null;
}) {
  const cinemaLabel =
    movie.uploadedByCinemaName ||
    (movie.cinemaNames && movie.cinemaNames.length > 0
      ? movie.cinemaNames.length === 1
        ? movie.cinemaNames[0]
        : `${movie.cinemaNames[0]} +${movie.cinemaNames.length - 1}`
      : null);

  return (
    <Link href={`/movies/${movie.id}`} className="block">
      <Poster movie={movie} />
      <div className="mt-3 px-0.5">
        {cinemaLabel && (
          <p className="mb-1 inline-flex max-w-full items-center gap-1 truncate rounded-full border border-brand/30 bg-brand/10 px-2 py-0.5 text-[11px] font-semibold text-brand">
            <span className="truncate">{cinemaLabel}</span>
          </p>
        )}
        <p className="truncate text-sm text-white/70">{movie.genres.join(" • ")}</p>
        <div className="mt-0.5 flex items-center justify-between text-sm">
          <span className="text-white/45">{movie.duration} min</span>
          {minPrice ? (
            <span className="font-semibold text-gold">From {formatNaira(displayTicketPrice(minPrice))}</span>
          ) : (
            <span className="text-white/40">
              {movie.status === "coming-soon" ? "Coming soon" : "Check times"}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
