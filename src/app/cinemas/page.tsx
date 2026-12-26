import Link from "next/link";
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
        Partner cinemas across all {cities.length} regions of Nigeria with live seat maps and instant QR entry.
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

      <section id="all-regions" className="mt-16 border-t border-white/10 pt-10">
        <h2 className="text-2xl font-bold">All regions in Nigeria ({cities.length})</h2>
        <p className="mt-1 text-sm text-white/60">
          Browse by state or FCT. Own a cinema in your region?{" "}
          <Link href="/partner" className="text-brand underline-offset-4 hover:underline">
            List it on SeatNaija
          </Link>
          .
        </p>
        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {cities.map((city) => {
            const count = cinemas.filter((c) => c.citySlug === city.slug).length;
            return (
              <Link
                key={city.slug}
                href={`/city/${city.slug}`}
                className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm transition hover:border-brand/50 hover:bg-white/10"
              >
                <span className="truncate">{city.name}</span>
                {count > 0 && (
                  <span className="ml-2 rounded-full bg-brand/20 px-2 py-0.5 text-xs font-semibold text-brand">
                    {count}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
