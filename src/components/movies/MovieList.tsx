import { Movie } from "@/types";
import SectionHeading from "@/components/ui/SectionHeading";
import MovieCard from "./MovieCard";

export default function MovieList({
  title,
  movies,
  minPrices = {},
  href,
}: {
  title: string;
  movies: Movie[];
  minPrices?: Record<string, number>;
  href?: string;
}) {
  if (movies.length === 0) return null;
  return (
    <section className="mx-auto max-w-6xl px-4 pt-20">
      <SectionHeading title={title} href={href} />
      <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
        {movies.map((m) => (
          <MovieCard key={m.id} movie={m} minPrice={minPrices[m.id] ?? null} />
        ))}
      </div>
    </section>
  );
}
