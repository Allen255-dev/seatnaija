import { Movie } from "@/types";
import SectionHeading from "@/components/ui/SectionHeading";
import MovieCard from "./MovieCard";

export default function MovieList({
  title,
  movies,
  href,
}: {
  title: string;
  movies: Movie[];
  href?: string;
}) {
  return (
    <section className="mx-auto max-w-6xl px-4 pt-20">
      <SectionHeading title={title} href={href} />
      <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
        {movies.map((m) => (
          <MovieCard key={m.id} movie={m} />
        ))}
      </div>
    </section>
  );
}
