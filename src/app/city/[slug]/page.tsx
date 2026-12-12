import { notFound } from "next/navigation";
import CinemaCard from "@/components/cinemas/CinemaCard";
import MovieList from "@/components/movies/MovieList";
import {
  getCinemaStatsMap,
  getCity,
  getLowestPriceByMovie,
  listCinemas,
  listMovies,
  listShowtimes,
} from "@/lib/catalogService";

export const dynamic = "force-dynamic";

export default async function CityPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const city = getCity(slug);
  if (!city) notFound();

  const cityCinemas = listCinemas({ city: slug });
  const showtimes = listShowtimes({ city: slug });
  const movieIds = new Set(showtimes.map((s) => s.movieId));
  const playing = listMovies().filter((m) => movieIds.has(m.id));
  const minPrices = getLowestPriceByMovie();
  const stats = getCinemaStatsMap();

  return (
    <>
      <div className="mx-auto max-w-6xl px-4 pt-12">
        <h1 className="text-4xl font-extrabold tracking-tight">Movies in {city.name}</h1>
        <p className="mt-1 text-white/60">
          {playing.length} movie(s) across {cityCinemas.length} partner cinema(s).
        </p>
      </div>
      <MovieList title="Now showing" movies={playing} minPrices={minPrices} />
      <section className="mx-auto max-w-6xl px-4 pt-14">
        <h2 className="mb-5 flex items-center gap-3 text-2xl font-bold">
          Cinemas in {city.name}
        </h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {cityCinemas.map((c) => (
            <CinemaCard key={c.id} cinema={c} stats={stats[c.id]} />
          ))}
        </div>
      </section>
    </>
  );
}
