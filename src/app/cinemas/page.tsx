import CinemaCard from "@/components/cinemas/CinemaCard";
import { cinemas, cities } from "@/data/cinemas";

export const metadata = { title: "Cinemas – SeatNaija" };

export default function CinemasPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="text-4xl font-extrabold tracking-tight">Cinemas</h1>
      {cities.map((city) => (
        <section key={city.slug} className="mt-10">
          <h2 className="mb-4 flex items-center gap-3 text-xl font-bold">
            {city.name}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {cinemas
              .filter((c) => c.citySlug === city.slug)
              .map((c) => (
                <CinemaCard key={c.id} cinema={c} />
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}
