import Link from "next/link";
import { Movie } from "@/types";
import { formatNaira } from "@/utils/formatNaira";
import Poster from "./Poster";

export default function MovieCard({
  movie,
  minPrice,
}: {
  movie: Movie;
  minPrice?: number | null;
}) {
  return (
    <Link href={`/movies/${movie.id}`} className="group block">
      <Poster
        movie={movie}
        className="group-hover:-translate-y-1.5 group-hover:border-brand/60 group-hover:shadow-[0_20px_50px_rgba(37,240,140,0.2)]"
      />
      <div className="mt-3 px-0.5">
        <p className="truncate text-sm text-white/70">{movie.genres.join(" • ")}</p>
        <div className="mt-0.5 flex items-center justify-between text-sm">
          <span className="text-white/45">{movie.duration} min</span>
          {minPrice ? (
            <span className="font-semibold text-gold">From {formatNaira(minPrice)}</span>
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
