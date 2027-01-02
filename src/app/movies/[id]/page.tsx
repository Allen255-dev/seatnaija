import { notFound } from "next/navigation";
import { getMovie, listCinemas, listCities, listShowtimes } from "@/lib/catalogService";
import ShowtimePicker from "@/components/booking/ShowtimePicker";
import Poster from "@/components/movies/Poster";
import MovieDetailsActions from "@/components/movies/MovieDetailsActions";

export const dynamic = "force-dynamic";

export default async function MoviePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const movie = getMovie(id);
  if (!movie) notFound();

  const showtimes = listShowtimes({ movieId: movie.id });
  const cinemas = listCinemas();
  const cities = listCities();

  return (
    <>
      <section className="mx-auto max-w-6xl px-4 pt-12">
        <div className="glass-strong relative overflow-hidden rounded-3xl p-6 sm:p-10">
          <div className="pointer-events-none absolute -left-10 -top-10 h-64 w-64 rounded-full bg-brand/12 blur-3xl" />
          <div className="relative flex flex-col gap-8 sm:flex-row">
            <Poster movie={movie} size="lg" priority className="mx-auto w-48 shrink-0 sm:mx-0 sm:w-56" />
            <div className="flex flex-1 flex-col">
              {movie.tagline && (
                <p className="text-xs font-bold uppercase tracking-widest text-brand">
                  {movie.tagline}
                </p>
              )}
              <h1 className="mt-1 text-4xl font-bold sm:text-5xl">{movie.title}</h1>
              {(movie.uploadedByCinemaName || (movie.cinemaNames && movie.cinemaNames.length > 0)) && (
                <p className="mt-2 inline-flex w-fit items-center gap-2 rounded-full border border-brand/30 bg-brand/10 px-3 py-1 text-xs font-semibold text-brand">
                  <span>
                    {movie.uploadedByCinemaName
                      ? `Listed by ${movie.uploadedByCinemaName}`
                      : `Showing at ${movie.cinemaNames!.join(", ")}`}
                  </span>
                </p>
              )}
              <div className="mt-4 flex flex-wrap gap-2 text-sm">
                <span className="rounded-full bg-gold px-3 py-0.5 font-bold text-ink">
                  {movie.rating}
                </span>
                {[...movie.genres, `${movie.duration} min`, movie.language].map((t) => (
                  <span
                    key={t}
                    className="rounded-full border border-white/15 bg-white/5 px-3 py-0.5 text-white/85"
                  >
                    {t}
                  </span>
                ))}
              </div>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-white/75">{movie.synopsis}</p>

              {(movie.director || (movie.cast && movie.cast.length > 0)) && (
                <div className="mt-4 space-y-1 text-sm text-white/60">
                  {movie.director && (
                    <p>
                      <span className="font-semibold text-white/85">Director:</span> {movie.director}
                    </p>
                  )}
                  {movie.cast && movie.cast.length > 0 && (
                    <p>
                      <span className="font-semibold text-white/85">Starring:</span>{" "}
                      {movie.cast.join(", ")}
                    </p>
                  )}
                </div>
              )}

              <MovieDetailsActions movie={movie} cities={cities} />

              {movie.status === "coming-soon" && (
                <p className="mt-4 w-fit rounded-xl border border-gold/40 bg-gold/10 px-4 py-2 text-sm text-gold">
                  Coming soon. Tickets are not on sale yet.
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {movie.status === "now-showing" && (
        <div id="showtimes" className="scroll-mt-40">
          <ShowtimePicker showtimes={showtimes} cinemas={cinemas} cities={cities} />
        </div>
      )}
    </>
  );
}
