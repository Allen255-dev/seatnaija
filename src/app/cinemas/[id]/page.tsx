import { notFound } from "next/navigation";
import { getCinema, listMovies, listShowtimes } from "@/lib/catalogService";
import { glowFor } from "@/lib/glow";
import { formatNaira } from "@/utils/formatNaira";
import CinemaSchedule from "@/components/cinemas/CinemaSchedule";

export const dynamic = "force-dynamic";

export default async function CinemaPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const cinema = getCinema(id);
  if (!cinema) notFound();

  const showtimes = listShowtimes({ cinemaId: cinema.id });
  const movieIds = new Set(showtimes.map((s) => s.movieId));
  const playing = listMovies().filter((m) => movieIds.has(m.id));

  return (
    <>
      <section className="mx-auto max-w-6xl px-4 pt-12">
        <div className="glass-strong overflow-hidden rounded-3xl">
          <div className="relative h-32 sm:h-44" style={glowFor(cinema.id)}>
            <span className="glass absolute right-5 top-5 rounded-full px-3 py-1 text-xs font-semibold">
              {cinema.city}
            </span>
          </div>
          <div className="p-6 sm:p-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="text-4xl font-bold sm:text-5xl">{cinema.name}</h1>
                <p className="mt-1 text-white/60">{cinema.address}</p>
              </div>
              <p className="text-sm text-white/60">
                Tickets from{" "}
                <span className="font-display text-xl font-bold text-gold">
                  {formatNaira(cinema.basePrice)}
                </span>
              </p>
            </div>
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

      <CinemaSchedule movies={playing} showtimes={showtimes} />
    </>
  );
}
