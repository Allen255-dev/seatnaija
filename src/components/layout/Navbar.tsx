import Link from "next/link";
import { movies } from "@/data/movies";

const links = [
  { href: "/movies", label: "Movies" },
  { href: "/cinemas", label: "Cinemas" },
  { href: "/#how", label: "How it works" },
  { href: "/tickets", label: "My tickets" },
];

export default function Navbar() {
  const top = movies.filter((m) => m.status === "now-showing").slice(0, 5);

  return (
    <header className="sticky top-0 z-50 px-3 pt-3">
      <div className="glass mx-auto max-w-6xl rounded-2xl">
        <nav className="flex items-center justify-between gap-4 px-4 py-3">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-ink shadow-[0_0_24px_rgba(37,240,140,0.45)]">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
                <path
                  d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4V8Z"
                  stroke="currentColor"
                  strokeWidth="2"
                />
                <path d="M10 9v6" stroke="currentColor" strokeWidth="2" strokeDasharray="1.5 2" />
              </svg>
            </span>
            <span className="font-display text-xl font-extrabold">
              Seat<span className="text-brand">Naija</span>
            </span>
          </Link>

          <div className="hidden items-center gap-1 md:flex">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="rounded-full px-3.5 py-1.5 text-sm font-medium text-white/70 transition hover:bg-white/10 hover:text-white"
              >
                {l.label}
              </Link>
            ))}
          </div>

          <Link href="/find-ticket" className="btn-primary btn-sm">
            Find my ticket
          </Link>
        </nav>

        <div className="flex items-center gap-5 overflow-x-auto whitespace-nowrap border-t border-white/10 px-4 py-2.5 text-sm">
          <span className="rounded-full bg-gold px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-ink">
            Box office
          </span>
          {top.map((m, i) => (
            <Link
              key={m.id}
              href={`/movies/${m.id}`}
              className="flex items-center gap-1.5 font-medium text-white/80 hover:text-white"
            >
              <span className="font-bold text-gold">#{i + 1}</span>
              {m.title}
            </Link>
          ))}
        </div>

        <div className="flex justify-around border-t border-white/10 py-2 text-sm text-white/70 md:hidden">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-white">
              {l.label}
            </Link>
          ))}
        </div>
      </div>
    </header>
  );
}
