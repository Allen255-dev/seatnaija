import Link from "next/link";
import { notFound } from "next/navigation";
import { cinemas } from "@/data/cinemas";
import { movies } from "@/data/movies";
import { getCinema, getShowtimesForCinema } from "@/lib/api";
import { glowFor } from "@/lib/glow";
import { formatNaira } from "@/utils/formatNaira";
import Poster from "@/components/movies/Poster";
import SectionHeading from "@/components/ui/SectionHeading";

export function generateStaticParams() {
  return cinemas.map((c) => ({ id: c.id }));
}

export default async function CinemaPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const cinema = getCinema(id);
  if (!cinema) notFound();

  const all = getShowtimesForCinema(cinema.id);
  const today = all.filter((s) => s.day === 0);
  const playing = movies.filter((m) => all.some((s) => s.movieId === m.id));

  return (
    <>
      <section className="mx-auto max-w-6xl px-4 pt-12">
        <div className="glass-strong overflow-hidden rounded-3xl">
          <div className="h-32 sm:h-40" style={glowFor(cinema.id)} />
          <div className="p-6 sm:p-8">
            <h1 className="text-4xl font-bold sm:text-5xl">{cinema.name}</h1>
            <p className="mt-1 text-white/55">{cinema.address}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {cinema.amenities.map((a) => (
                <span
                  key={a}
                  className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-sm text-white/80"
                >
                  {a}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-14">
        <SectionHeading title="Showing today" />
        <div className="space-y-4">
          {playing.map((m) => {
            const times = today.filter((s) => s.movieId === m.id);
            return (
              <div key={m.id} className="glass flex gap-4 rounded-2xl p-4">
                <Poster movie={m} size="sm" className="w-20 shrink-0 !rounded-xl" />
                <div className="flex-1">
                  <Link
                    href={`/movies/${m.id}`}
                    className="font-display text-xl font-bold hover:text-brand"
                  >
                    {m.title}
                  </Link>
                  <p className="text-sm text-white/55">
                    {m.genres.join(", ")}, {m.duration} min
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {times.length === 0 && (
                      <span className="text-sm text-white/45">No shows today</span>
                    )}
                    {times.map((s) => (
                      <Link
                        key={s.id}
                        href={`/booking/${s.id}`}
                        className="glass glass-hover rounded-xl px-3.5 py-2 text-center"
                      >
                        <div className="font-bold">{s.time}</div>
                        <div className="text-[11px] text-gold">
                          {s.format}, {formatNaira(s.price)}
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}
