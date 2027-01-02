"use client";

import Link from "next/link";

export default function PartnerAgreementPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 print:max-w-none print:bg-white print:p-8 print:text-black">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/partner" className="btn-ghost text-sm">
          ← Back to Partner Application
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="btn-primary text-sm"
        >
          Print / Save as PDF
        </button>
      </div>

      <article className="glass space-y-6 rounded-3xl p-6 text-sm leading-relaxed text-white/85 sm:p-10 print:border-0 print:bg-white print:p-0 print:text-black print:shadow-none">
        <header className="border-b border-white/15 pb-4 print:border-black/20">
          <p className="text-xs font-semibold uppercase tracking-wider text-gold print:text-black">
            SeatNaija Cinema Partnership Agreement
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-white print:text-black">
            Cinema Onboarding &amp; Ticketing Agreement
          </h1>
          <p className="mt-1 text-xs text-white/60 print:text-black/70">
            Version 1.0 · Effective upon signing by an authorized representative of the Partner Cinema.
          </p>
        </header>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-white print:text-black">1. Parties &amp; Verification</h2>
          <p>
            This Agreement is entered into between <strong>SeatNaija</strong> (&ldquo;Platform&rdquo;) and
            the verified physical cinema business (&ldquo;Partner Cinema&rdquo;) named in the
            accompanying onboarding submission. Partner Cinema confirms that it is a real, actively
            operating physical cinema in Nigeria and that its CAC registration details, branch
            addresses, hall layouts, and bank account details provided are accurate.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-white print:text-black">2. Subscription &amp; Platform Fees</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong>Monthly Subscription:</strong> Partner Cinema agrees to pay{" "}
              <strong>₦25,000 per month</strong> for online seat-map hosting, QR ticket generation,
              door-scanning portal access, and standing-table box-office tools.
            </li>
            <li>
              <strong>Online Ticket Markup:</strong> Partner Cinema sets its base ticket price.
              SeatNaija adds a <strong>₦1,000 platform &amp; service markup</strong> per online ticket
              sold (e.g., a ₦4,000 cinema ticket is listed at ₦5,000 online), from which SeatNaija
              retains its platform fee and settles the cinema&apos;s ticket share to the nominated
              business bank account.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-white print:text-black">3. Seat Allocation &amp; Door Scanning</h2>
          <p>
            Partner Cinema agrees to honour all valid QR tickets issued by SeatNaija for the seats
            allocated to online sales, and to ensure at least one designated staff member is
            assigned to scan guest QR codes at the hall entrance using the SeatNaija Portal.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-white print:text-black">4. Payouts &amp; Refunds</h2>
          <p>
            Online ticket proceeds due to Partner Cinema are settled to the verified business bank
            account provided during onboarding. Refunds for cancelled or rescheduled showtimes may be
            issued through the SeatNaija Portal in line with Partner Cinema&apos;s showtime policy.
          </p>
        </section>

        <section className="space-y-4 border-t border-white/15 pt-6 print:border-black/20">
          <h2 className="text-base font-bold text-white print:text-black">5. Authorized Signature</h2>
          <div className="grid gap-6 sm:grid-cols-2">
            <div className="space-y-4 rounded-xl border border-white/15 p-4 print:border-black/30">
              <p className="text-xs font-semibold uppercase text-white/60 print:text-black/70">
                For Partner Cinema
              </p>
              <div>
                <p className="text-xs text-white/75 print:text-black">Registered Business Name:</p>
                <div className="mt-5 border-b border-white/35 print:border-black/60" />
              </div>
              <div>
                <p className="text-xs text-white/75 print:text-black">Authorized Signatory Name:</p>
                <div className="mt-5 border-b border-white/35 print:border-black/60" />
              </div>
              <div>
                <p className="text-xs text-white/75 print:text-black">Role / Title:</p>
                <div className="mt-5 border-b border-white/35 print:border-black/60" />
              </div>
              <div>
                <p className="text-xs text-white/75 print:text-black">Signature &amp; Date:</p>
                <div className="mt-5 border-b border-white/35 print:border-black/60" />
              </div>
            </div>
            <div className="space-y-4 rounded-xl border border-white/15 p-4 print:border-black/30">
              <p className="text-xs font-semibold uppercase text-white/60 print:text-black/70">
                For SeatNaija
              </p>
              <p>Representative: SeatNaija Operations</p>
              <p>Verification Status: Pending Review</p>
              <div>
                <p className="text-xs text-white/75 print:text-black">Signature &amp; Date:</p>
                <div className="mt-5 border-b border-white/35 print:border-black/60" />
              </div>
            </div>
          </div>
        </section>
      </article>
    </div>
  );
}
