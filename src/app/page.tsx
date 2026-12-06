import Link from "next/link";
import MovieList from "@/components/movies/MovieList";
import Poster from "@/components/movies/Poster";
import CinemaCard from "@/components/cinemas/CinemaCard";
import HeroSearch from "@/components/layout/HeroSearch";
import SectionHeading from "@/components/ui/SectionHeading";
import { movies } from "@/data/movies";
import { cinemas, cities } from "@/data/cinemas";
import { formatNaira } from "@/utils/formatNaira";

const steps = [
  { title: "Pick a movie", text: "Browse what is showing in your city." },
  { title: "Choose your seats", text: "See the hall and tap the exact seats you want." },
  { title: "Pay in naira", text: "Use card, bank transfer or USSD. Your QR ticket arrives instantly." },
];

export default function Home() {
  const nowShowing = movies.filter((m) => m.status === "now-showing");
  const comingSoon = movies.filter((m) => m.status === "coming-soon");
  const featured = nowShowing[0];

  const stats = [
    { value: String(cinemas.length), label: "partner cinemas" },
    { value: String(cities.length), label: "cities" },
    { value: formatNaira(Math.min(...cinemas.map((c) => c.basePrice))), label: "tickets from" },
  ];

  return (
    <>
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-4 pt-14 lg:grid-cols-[1.05fr_0.95fr]">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-sm text-white/75">
            <span className="h-2 w-2 rounded-full bg-brand shadow-[0_0_10px_rgba(37,240,140,0.9)]" />
            Now booking in {cities.map((c) => c.name).join(", ")}
          </span>
          <h1 className="mt-6 text-[2.6rem] font-bold leading-[1.04] sm:text-6xl lg:text-[4rem]">
            Movies across <span className="text-brand">Nigeria.</span> One place to book.
          </h1>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-white/65">
            Compare showtimes across partner cinemas, lock your exact seat on the hall map,
            and pay seamlessly in naira.
          </p>
          <HeroSearch />

          <dl className="mt-10 flex gap-8 border-t border-white/10 pt-6">
            {stats.map((s) => (
              <div key={s.label}>
                <dt className="font-display text-2xl font-bold">{s.value}</dt>
                <dd className="text-sm text-white/50">{s.label}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative">
          <div className="absolute -inset-6 rounded-full bg-brand/10 blur-3xl" />
          <div className="glass-strong relative rounded-3xl p-5 sm:p-6">
            <div className="flex gap-5">
              <Poster movie={featured} size="lg" className="w-36 shrink-0 sm:w-44" />
              <div className="flex min-w-0 flex-col">
                <span className="w-fit rounded-full bg-gold/15 px-3 py-1 text-xs font-semibold text-gold">
                  Featured pick
                </span>
                <h2 className="mt-3 text-2xl font-bold sm:text-3xl">{featured.title}</h2>
                <p className="mt-1 text-sm text-white/55">
                  {featured.genres.join(", ")}, {featured.duration} min, rated {featured.rating}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-white/70">{featured.synopsis}</p>
                <div className="mt-auto flex flex-wrap gap-2 pt-5">
                  <Link href={`/movies/${featured.id}`} className="btn-primary btn-sm">
                    Get tickets
                  </Link>
                  <Link href="/cinemas" className="chip">
                    Browse cinemas
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <MovieList title="Now showing" movies={nowShowing} href="/movies" />
      <MovieList title="Coming soon" movies={comingSoon} />

      <section className="mx-auto max-w-6xl px-4 pt-20">
        <SectionHeading title="Cinemas near you" href="/cinemas" />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {cinemas.map((c) => (
            <CinemaCard key={c.id} cinema={c} />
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
              <p className="mt-1 text-sm text-white/60">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-20">
        <div className="glass-strong relative overflow-hidden rounded-3xl p-8 sm:p-12">
          <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-brand/10 blur-3xl" />
          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-2xl font-bold sm:text-3xl">Run a cinema?</h2>
              <p className="mt-2 max-w-md text-white/65">
                List your halls and showtimes, sell tickets online, and scan guests in at
                the door.
              </p>
            </div>
            <Link href="/partner" className="btn-primary shrink-0">
              List your cinema
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
