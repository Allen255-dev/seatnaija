import { notFound } from "next/navigation";
import CinemaCard from "@/components/cinemas/CinemaCard";
import MovieList from "@/components/movies/MovieList";
import { cities } from "@/data/cinemas";
import { movies } from "@/data/movies";
import { getCity, getCinemasByCity, getShowtimesForCinema } from "@/lib/api";

export function generateStaticParams() {
  return cities.map((c) => ({ slug: c.slug }));
}

export default async function CityPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const city = getCity(slug);
  if (!city) notFound();

  const cityCinemas = getCinemasByCity(slug);
  const movieIds = new Set(
    cityCinemas.flatMap((c) => getShowtimesForCinema(c.id).map((s) => s.movieId))
  );
  const playing = movies.filter((m) => movieIds.has(m.id));

  return (
    <>
      <div className="mx-auto max-w-6xl px-4 pt-12">
        <h1 className="text-4xl font-extrabold tracking-tight">Movies in {city.name}</h1>
      </div>
      <MovieList title="Now showing" movies={playing} />
      <section className="mx-auto max-w-6xl px-4 pt-14">
        <h2 className="mb-5 flex items-center gap-3 text-2xl font-bold">
          Cinemas in {city.name}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cityCinemas.map((c) => (
            <CinemaCard key={c.id} cinema={c} />
          ))}
        </div>
      </section>
    </>
  );
}
