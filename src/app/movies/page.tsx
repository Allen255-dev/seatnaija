import MovieBrowser from "@/components/movies/MovieBrowser";
import {
  getLowestPriceByMovie,
  listCinemas,
  listCities,
  listMovies,
  listShowtimes,
} from "@/lib/catalogService";

export const dynamic = "force-dynamic";
export const metadata = { title: "Movies – SeatNaija" };

export default async function MoviesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const sp = await searchParams;
  const movies = listMovies();
  const cities = listCities();
  const minPrices = getLowestPriceByMovie();
  const cinemas = listCinemas();
  const showtimes = listShowtimes();

  const cinemaCityMap = new Map(cinemas.map((c) => [c.id, c.citySlug]));
  const movieIdsByCity: Record<string, string[]> = {};
  for (const s of showtimes) {
    const slug = cinemaCityMap.get(s.cinemaId);
    if (!slug) continue;
    const arr = (movieIdsByCity[slug] ??= []);
    if (!arr.includes(s.movieId)) arr.push(s.movieId);
  }

  return (
    <MovieBrowser
      movies={movies}
      cities={cities}
      minPrices={minPrices}
      initialQuery={typeof sp.q === "string" ? sp.q : ""}
      initialStatus={typeof sp.status === "string" ? sp.status : "all"}
      movieIdsByCity={movieIdsByCity}
    />
  );
}
