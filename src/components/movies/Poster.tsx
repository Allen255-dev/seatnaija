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
  priority?: boolean;
  className?: string;
}) {
  const letter = movie.title.replace(/^The /, "").charAt(0);
  const customPoster =
    movie.posterUrl && !movie.posterUrl.startsWith("/images/posters/")
      ? movie.posterUrl
      : null;

  return (
    <div
      className={`relative aspect-[2/3] overflow-hidden rounded-2xl border border-white/15 shadow-xl transition duration-300 ${className}`}
      style={glowFor(movie.id)}
    >
      {customPoster ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={customPoster}
          alt={`${movie.title} poster`}
          className="h-full w-full object-cover"
        />
      ) : (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-30"
            style={{
              backgroundImage:
                "radial-gradient(circle at 80% 20%, rgba(255,255,255,0.14), transparent 45%), repeating-linear-gradient(135deg, rgba(255,255,255,0.03) 0 1px, transparent 1px 14px)",
            }}
          />
          <span
            aria-hidden="true"
            className="font-display pointer-events-none absolute -bottom-6 -right-2 select-none text-[9rem] font-extrabold leading-none text-white/[0.08]"
          >
            {letter}
          </span>
        </>
      )}

      <div className="absolute inset-0 bg-[linear-gradient(to_top,rgba(5,7,10,0.92)_6%,rgba(5,7,10,0.28)_48%,transparent_75%)]" />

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
        {size !== "sm" && (
          <p className="mb-1 text-[11px] font-medium uppercase tracking-wider text-brand/90">
            {movie.genres[0]}
          </p>
        )}
        <p className={`font-display font-bold leading-[1.05] text-white drop-shadow ${titleSize[size]}`}>
          {movie.title}
        </p>
        {size === "lg" && movie.tagline && (
          <p className="mt-1.5 line-clamp-2 text-xs text-white/65">{movie.tagline}</p>
        )}
      </div>
    </div>
  );
}
