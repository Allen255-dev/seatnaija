import Link from "next/link";
import MovieList from "@/components/movies/MovieList";
import CinemaCard from "@/components/cinemas/CinemaCard";
import HeroSearch from "@/components/layout/HeroSearch";
import FeaturedShowcase from "@/components/home/FeaturedShowcase";
import SectionHeading from "@/components/ui/SectionHeading";
import {
  getCinemaStatsMap,
  getLowestPriceByMovie,
  listCinemas,
  listCities,
  listMovies,
  listShowtimes,
} from "@/lib/catalogService";
import { formatNaira } from "@/utils/formatNaira";
import { lagosIsoDate } from "@/utils/dates";

export const dynamic = "force-dynamic";

const steps = [
  {
    title: "Pick a movie",
    text: "Browse what is showing across partner cinemas in your city.",
  },
  {
    title: "Choose your seats",
    text: "See the live hall map, pick Standard or VIP seats, and lock them for 10 minutes.",
  },
  {
    title: "Pay in naira",
    text: "Pay via card, bank transfer, or USSD. Your QR ticket arrives immediately.",
  },
];

export default function Home() {
  const allMovies = listMovies();
  const nowShowing = allMovies.filter((m) => m.status === "now-showing");
  const comingSoon = allMovies.filter((m) => m.status === "coming-soon");
  const featuredMovies = nowShowing.filter((m) => m.featured);
  const spotlight = featuredMovies.length > 0 ? featuredMovies : nowShowing.slice(0, 3);

  const cinemas = listCinemas();
  const cities = listCities();
  const minPrices = getLowestPriceByMovie();
  const cinemaStats = getCinemaStatsMap();

  const todayShows = listShowtimes({ showDate: lagosIsoDate(0) });
  const cinemaMap = new Map(cinemas.map((c) => [c.id, c]));
  const quickShowsByMovie: Record<
    string,
    (typeof todayShows[number] & { cinemaName: string; city: string })[]
  > = {};
  for (const s of todayShows) {
    const c = cinemaMap.get(s.cinemaId);
    if (!c || (s.seatsLeft ?? 0) === 0) continue;
    (quickShowsByMovie[s.movieId] ??= []).push({
      ...s,
      cinemaName: c.name,
      city: c.city,
    });
  }

  const lowest = cinemas.length
    ? Math.min(...cinemas.map((c) => c.basePrice))
    : 5000;

  const stats = [
    { value: String(cinemas.length), label: "partner cinemas" },
    { value: String(cities.length), label: "regions & FCT" },
    { value: String(todayShows.length), label: "shows today" },
    { value: formatNaira(lowest), label: "tickets from" },
  ];

  return (
    <>
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-4 pt-12 lg:grid-cols-[1.05fr_0.95fr]">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-sm text-white/80">
            <span className="h-2 w-2 rounded-full bg-brand shadow-[0_0_10px_rgba(37,240,140,0.9)]" />
            Now booking across all {cities.length} regions of Nigeria
          </span>
          <h1 className="mt-6 text-[2.6rem] font-bold leading-[1.04] sm:text-6xl lg:text-[4rem]">
            Movies across <span className="text-brand">Nigeria.</span> One place to book.
          </h1>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-white/70">
            Compare live showtimes across partner cinemas, lock your exact seat on the hall map,
            and pay seamlessly in naira.
          </p>
          <HeroSearch cities={cities} />

          <dl className="mt-10 grid grid-cols-2 gap-6 border-t border-white/10 pt-6 sm:grid-cols-4">
            {stats.map((s) => (
              <div key={s.label}>
                <dt className="font-display text-2xl font-bold">{s.value}</dt>
                <dd className="text-sm text-white/55">{s.label}</dd>
              </div>
            ))}
          </dl>
        </div>

        <FeaturedShowcase movies={spotlight} quickShowsByMovie={quickShowsByMovie} />
      </section>

      <MovieList title="Now showing" movies={nowShowing} minPrices={minPrices} href="/movies" />
      <MovieList title="Coming soon" movies={comingSoon} minPrices={minPrices} href="/movies?status=coming-soon" />

      <section className="mx-auto max-w-6xl px-4 pt-20">
        <SectionHeading title="Cinemas near you" href="/cinemas" />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {cinemas.map((c) => (
            <CinemaCard key={c.id} cinema={c} stats={cinemaStats[c.id]} />
          ))}
        </div>
      </section>

      <section id="how" className="mx-auto max-w-6xl scroll-mt-40 px-4 pt-20">
        <SectionHeading title="How it works" />
        <div className="grid gap-5 sm:grid-cols-3">
          {steps.map((s, i) => (
            <div key={s.title} className="glass rounded-2xl p-6">
              <div className="mb-4 flex h-9 w-9 items-center justify-center rounded-full bg-brand font-bold text-ink">
                {i + 1}
              </div>
              <h3 className="text-lg font-bold">{s.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-white/65">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-20">
        <div className="glass-strong relative overflow-hidden rounded-3xl p-8 sm:p-12">
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-brand/12 blur-3xl" />
          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-2xl font-bold sm:text-3xl">Run a cinema?</h2>
              <p className="mt-2 max-w-md text-white/70">
                List your halls and showtimes, sell tickets online, and scan guests in at
                the door with our cinema portal.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/partner" className="btn-primary shrink-0">
                List your cinema
              </Link>
              <Link href="/portal" className="btn-secondary shrink-0">
                Staff portal
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
