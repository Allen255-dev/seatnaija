import Link from "next/link";

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="font-display text-4xl font-extrabold tracking-tight">Terms &amp; Conditions</h1>
      <p className="mt-2 text-white/60">
        Last updated: December 2026. These terms govern cinema partners and guests using SeatNaija.
      </p>

      <div className="glass mt-8 space-y-6 rounded-3xl p-6 text-sm leading-relaxed text-white/80 sm:p-8">
        <section>
          <h2 className="text-lg font-bold text-white">1. Verified Cinema Requirement</h2>
          <p className="mt-2">
            Only verified, existing physical cinemas in Nigeria may list showtimes and sell tickets
            online through SeatNaija. Partner cinemas must provide a valid physical address and
            confirm active operations before their portal and online ticket sales are activated.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-bold text-white">2. Monthly Subscription</h2>
          <p className="mt-2">
            Partner cinemas are required to maintain an active monthly subscription starting at{" "}
            <span className="font-semibold text-gold">₦25,000 per month</span>. Subscriptions
            cover online seat-map hosting, QR ticket generation, door-scanning access, and standing
            table box-office tools.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-bold text-white">3. Ticket Pricing &amp; Platform Markup</h2>
          <p className="mt-2">
            Cinemas set their base ticket price (for example, ₦4,000). SeatNaija adds a{" "}
            <span className="font-semibold text-gold">₦1,000 platform &amp; service markup</span>{" "}
            per ticket (so a ₦4,000 cinema ticket is listed at ₦5,000 online), from which SeatNaija
            retains at least ₦500 per ticket sold.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-bold text-white">4. Door Scanning &amp; Standing Table Sales</h2>
          <p className="mt-2">
            Verified cinema staff receive access to the SeatNaija Portal to scan guest QR tickets at
            the door and issue instant walk-up tickets from their standing table (box office) using
            cash, POS, or bank transfer.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-bold text-white">5. Refunds &amp; Cancellations</h2>
          <p className="mt-2">
            Seat holds expire after 10 minutes if unpaid. Paid tickets may be refunded by authorized
            cinema staff through the portal in accordance with the cinema&apos;s showtime policy.
          </p>
        </section>
      </div>

      <div className="mt-6 flex gap-3">
        <Link href="/partner" className="btn-primary">
          List your cinema
        </Link>
        <Link href="/movies" className="btn-ghost">
          Browse movies
        </Link>
      </div>
    </div>
  );
}
