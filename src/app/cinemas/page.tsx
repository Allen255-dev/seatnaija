import CinemaCard from "@/components/cinemas/CinemaCard";
import { getCinemaStatsMap, listCinemas, listCities } from "@/lib/catalogService";

export const dynamic = "force-dynamic";
export const metadata = { title: "Cinemas – SeatNaija" };

export default function CinemasPage() {
  const cities = listCities();
  const cinemas = listCinemas();
  const stats = getCinemaStatsMap();

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="text-4xl font-extrabold tracking-tight">Cinemas</h1>
      <p className="mt-1 text-white/60">
        Partner cinemas across Nigeria with live seat maps and instant QR entry.
      </p>

      {cities.map((city) => {
        const list = cinemas.filter((c) => c.citySlug === city.slug);
        if (list.length === 0) return null;
        return (
          <section key={city.slug} className="mt-10">
            <h2 className="mb-4 flex items-center gap-3 text-xl font-bold">
              {city.name}
              <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-xs font-medium text-white/65">
                {list.length}
              </span>
            </h2>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((c) => (
                <CinemaCard key={c.id} cinema={c} stats={stats[c.id]} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
