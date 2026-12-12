"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useBooking } from "@/context/BookingContext";

const links = [
  { href: "/movies", label: "Movies" },
  { href: "/cinemas", label: "Cinemas" },
  { href: "/#how", label: "How it works" },
  { href: "/tickets", label: "My tickets" },
];

export default function NavbarClient({
  topMovies,
}: {
  topMovies: { id: string; title: string }[];
}) {
  const pathname = usePathname();
  const { hydrated, ticketRefs, booking } = useBooking();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(id);
  }, []);
  const ticketCount = hydrated ? ticketRefs.length : 0;
  const hasHold = hydrated && booking && booking.expiresAt > now;

  const isActive = (href: string) => {
    if (href.startsWith("/#")) return false;
    return pathname === href || pathname.startsWith(href + "/");
  };

  return (
    <header className="sticky top-0 z-40 px-3 pt-3">
      <div className="glass mx-auto max-w-6xl rounded-2xl">
        <nav aria-label="Primary" className="flex items-center justify-between gap-4 px-4 py-3">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-ink shadow-[0_0_24px_rgba(37,240,140,0.45)]">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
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

          <ul className="hidden items-center gap-1 md:flex">
            {links.map((l) => {
              const active = isActive(l.href);
              return (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    aria-current={active ? "page" : undefined}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                      active
                        ? "nav-link-active"
                        : "text-white/75 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    {l.label}
                    {l.href === "/tickets" && ticketCount > 0 && (
                      <span className="rounded-full bg-brand px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-ink">
                        {ticketCount}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="flex items-center gap-2">
            {hasHold && (
              <Link
                href="/checkout"
                className="hidden rounded-full border border-gold/50 bg-gold/15 px-3 py-1.5 text-xs font-bold text-gold transition hover:bg-gold/25 sm:inline-flex"
              >
                Resume checkout
              </Link>
            )}
            <Link href="/find-ticket" className="btn-primary btn-sm">
              Find my ticket
            </Link>
          </div>
        </nav>

        <div className="flex items-center gap-4 overflow-x-auto whitespace-nowrap border-t border-white/10 px-4 py-2 text-sm">
          <span className="shrink-0 rounded-full bg-gold px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-ink">
            Box office
          </span>
          {topMovies.map((m, i) => (
            <Link
              key={m.id}
              href={`/movies/${m.id}`}
              className="flex items-center gap-1.5 font-medium text-white/80 transition hover:text-brand"
            >
              <span className="font-bold text-gold">#{i + 1}</span>
              {m.title}
            </Link>
          ))}
        </div>

        <nav
          aria-label="Mobile"
          className="flex justify-around border-t border-white/10 py-2 text-sm text-white/75 md:hidden"
        >
          {links.map((l) => {
            const active = isActive(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-full px-2.5 py-1 transition ${
                  active ? "font-bold text-brand" : "hover:text-white"
                }`}
              >
                {l.label}
                {l.href === "/tickets" && ticketCount > 0 ? ` (${ticketCount})` : ""}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
