import MovieBrowser from "@/components/movies/MovieBrowser";
import { movies } from "@/data/movies";

export const metadata = { title: "Movies – SeatNaija" };

export default function MoviesPage() {
  return <MovieBrowser movies={movies} />;
}
