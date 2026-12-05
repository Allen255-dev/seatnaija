import { Movie } from "@/types";
import { glowFor } from "@/lib/glow";

const titleSize = { sm: "text-sm", md: "text-xl", lg: "text-3xl" } as const;

export default function Poster({
  movie,
  size = "md",
  className = "",
}: {
  movie: Movie;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const letter = movie.title.replace(/^The /, "").charAt(0);

  return (
    <div
      className={`relative aspect-[2/3] overflow-hidden rounded-2xl border border-white/15 shadow-xl transition duration-300 ${className}`}
      style={glowFor(movie.id)}
    >
      <span
        aria-hidden
        className="font-display pointer-events-none absolute -bottom-6 -right-2 select-none text-[9rem] font-extrabold leading-none text-white/[0.07]"
      >
        {letter}
      </span>
      <div className="absolute inset-0 bg-[linear-gradient(to_top,rgba(8,11,16,0.85),transparent_55%)]" />

      {size !== "sm" && (
        <span className="glass absolute left-3 top-3 rounded-full px-2.5 py-0.5 text-xs font-semibold">
          {movie.rating}
        </span>
      )}
      {size !== "sm" && movie.status === "coming-soon" && (
        <span className="absolute right-3 top-3 rounded-full bg-gold px-2.5 py-0.5 text-xs font-bold text-ink">
          Soon
        </span>
      )}

      <div className="absolute inset-x-0 bottom-0 p-3 sm:p-4">
        {size !== "sm" && <p className="mb-1 text-[11px] text-white/60">{movie.genres[0]}</p>}
        <p className={`font-display font-bold leading-[1.05] ${titleSize[size]}`}>
          {movie.title}
        </p>
      </div>
    </div>
  );
}
