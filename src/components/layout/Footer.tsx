import Link from "next/link";
import { listCities } from "@/lib/catalogService";

function Col({ title, items }: { title: string; items: { href?: string; label: string }[] }) {
  return (
    <div>
      <p className="text-sm font-semibold">{title}</p>
      <ul className="mt-4 space-y-2.5 text-sm text-white/55">
        {items.map((i) => (
          <li key={i.label}>
            {i.href ? (
              <Link href={i.href} className="transition hover:text-white">
                {i.label}
              </Link>
            ) : (
              i.label
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Footer() {
  const cities = listCities();
  return (
    <footer className="mx-auto mt-24 max-w-6xl px-3 pb-6">
      <div className="glass rounded-3xl p-8 sm:p-10">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div>
            <p className="font-display text-xl font-bold">
              Seat<span className="text-brand">Naija</span>
            </p>
            <p className="mt-3 max-w-xs text-sm text-white/55">
              Cinema tickets across Nigeria. Choose your seat, pay in naira, and walk in
              with a QR code.
            </p>
          </div>
          <Col
            title="Explore"
            items={[
              { href: "/movies", label: "Movies" },
              { href: "/cinemas", label: "Cinemas" },
              { href: "/tickets", label: "My tickets" },
              { href: "/find-ticket", label: "Find my ticket" },
              { href: "/partner", label: "List your cinema" },
              { href: "/portal", label: "Cinema portal" },
            ]}
          />
          <Col
            title="Regions"
            items={[
              ...cities.slice(0, 5).map((c) => ({ href: `/city/${c.slug}`, label: c.name })),
              { href: "/cinemas#all-regions", label: `All ${cities.length} regions →` },
            ]}
          />
          <Col
            title="Pay with"
            items={[
              { label: "Debit or credit card" },
              { label: "Bank transfer" },
              { label: "USSD (*737# / *901#)" },
            ]}
          />
        </div>
        <div className="mt-10 flex flex-col gap-2 border-t border-white/10 pt-6 text-xs text-white/45 sm:flex-row sm:justify-between">
          <p>© 2026 SeatNaija. All rights reserved.</p>
          <p>Made in Nigeria</p>
        </div>
      </div>
    </footer>
  );
}
