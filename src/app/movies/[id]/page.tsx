import { notFound } from "next/navigation";
import { movies } from "@/data/movies";
import { cinemas } from "@/data/cinemas";
import { getMovie, getShowtimesForMovie } from "@/lib/api";
import ShowtimePicker from "@/components/booking/ShowtimePicker";
import Poster from "@/components/movies/Poster";

export function generateStaticParams() {
  return movies.map((m) => ({ id: m.id }));
}

export default async function MoviePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const movie = getMovie(id);
  if (!movie) notFound();

  const showtimes = getShowtimesForMovie(movie.id);

  return (
    <>
      <section className="mx-auto max-w-6xl px-4 pt-12">
        <div className="glass-strong relative overflow-hidden rounded-3xl p-6 sm:p-10">
          <div className="absolute -left-10 -top-10 h-64 w-64 rounded-full bg-brand/10 blur-3xl" />
          <div className="relative flex flex-col gap-8 sm:flex-row">
            <Poster movie={movie} size="lg" className="w-48 shrink-0 sm:w-56" />
            <div className="flex flex-col">
              <h1 className="text-4xl font-bold sm:text-5xl">{movie.title}</h1>
              <div className="mt-4 flex flex-wrap gap-2 text-sm">
                <span className="rounded-full bg-gold px-3 py-0.5 font-bold text-ink">
                  {movie.rating}
                </span>
                {[...movie.genres, `${movie.duration} min`, movie.language].map((t) => (
                  <span
                    key={t}
                    className="rounded-full border border-white/15 bg-white/5 px-3 py-0.5 text-white/80"
                  >
                    {t}
                  </span>
                ))}
              </div>
              <p className="mt-5 max-w-xl text-lg text-white/70">{movie.synopsis}</p>

              {movie.status === "now-showing" ? (
                <a href="#showtimes" className="btn-primary mt-7 w-fit">
                  See showtimes
                </a>
              ) : (
                <p className="mt-6 w-fit rounded-xl border border-gold/40 bg-gold/10 px-4 py-2 text-sm text-gold">
                  Coming soon. Tickets are not on sale yet.
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {movie.status === "now-showing" && (
        <div id="showtimes" className="scroll-mt-40">
          <ShowtimePicker showtimes={showtimes} cinemas={cinemas} />
        </div>
      )}
    </>
  );
}
