"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { formatNaira } from "@/utils/formatNaira";
import type { PartnerBranch, PartnerHall, PartnerScanner } from "@/types";

type AdminTab = "leads" | "cinemas" | "bookings" | "controls";

type Totals = {
  grossSales: number;
  platformFees: number;
  totalDiscounts: number;
  paidBookings: number;
  refundedBookings: number;
  paidTickets: number;
  checkedInTickets: number;
  totalCinemas: number;
  activeCinemas: number;
  pendingCinemas: number;
  pendingLeads: number;
  totalMovies: number;
};

type CinemaRow = {
  id: string;
  name: string;
  city: string;
  area: string;
  address: string;
  basePrice: number;
  hallsCount: number;
  active: boolean;
  verified: boolean;
  cacNumber: string;
  mapsUrl: string;
  paystackSubaccount: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  grossSales: number;
  platformFees: number;
  paidBookings: number;
};

type BookingRow = {
  ref: string;
  movieTitle: string;
  cinemaName: string;
  city: string;
  hall: string;
  dateLabel: string;
  time: string;
  seats: string[];
  total: number;
  fee: number;
  name: string;
  email: string;
  phone: string;
  paymentMethod: string;
  status: string;
  checkedInAt: number | null;
  createdAt: number;
};

type LeadRow = {
  id: number;
  cinema: string;
  city: string;
  area: string;
  address: string;
  cac_number: string;
  maps_url: string;
  halls_count: number;
  name: string;
  phone: string;
  email: string;
  status: string;
  created_at: number;
  registered_business_name: string;
  business_phone: string;
  business_email: string;
  owner_name: string;
  owner_phone: string;
  owner_email: string;
  signatory_name: string;
  signatory_role: string;
  signatory_phone: string;
  signatory_email: string;
  bank_name: string;
  account_number: string;
  account_name: string;
  ticket_prices: string;
  usual_showtimes: string;
  online_seats_allocation: string;
  branches: PartnerBranch[];
  halls: PartnerHall[];
  scanners: PartnerScanner[];
  has_cac_certificate: boolean;
  cac_certificate_name: string;
  has_signed_agreement: boolean;
  signed_agreement_name: string;
};

type PromoRow = {
  code: string;
  description: string;
  discountType: string;
  discountValue: number;
  active: boolean;
  usesCount: number;
};

type StaffRow = {
  id: number;
  email: string;
  name: string;
  role: string;
  cinemaId: string | null;
  isOwner: boolean;
};

type AdminOverview = {
  paymentMode: "paystack" | "demo";
  totals: Totals;
  cinemas: CinemaRow[];
  bookings: BookingRow[];
  leads: LeadRow[];
  promos: PromoRow[];
  staffUsers: StaffRow[];
};

export default function AdminDashboardPage() {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [tab, setTab] = useState<AdminTab>("leads");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [approvingId, setApprovingId] = useState<number | null>(null);
  const [onboardResult, setOnboardResult] = useState<{
    leadId: number;
    cinemas: { id: string; name: string; city: string }[];
    accounts: { email: string; name: string; role: string; tempPassword: string }[];
  } | null>(null);

  const [staffForm, setStaffForm] = useState({
    name: "",
    email: "",
    role: "admin",
    cinemaId: "",
    password: "",
  });

  const load = useCallback(async (search = "") => {
    try {
      const qs = search.trim() ? `?q=${encodeURIComponent(search.trim())}` : "";
      const res = await fetch(`/api/admin/overview${qs}`, { cache: "no-store" });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "Could not load admin overview.");
      setData(d);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not load admin overview.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(t);
  }, [load]);

  async function updateLeadStatus(id: number, status: string) {
    if (status === "onboarded") {
      await approveLead(id);
      return;
    }
    setErr("");
    setMsg("");
    const res = await fetch(`/api/portal/leads/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErr(d.error ?? "Could not update application status.");
      return;
    }
    setMsg(`Application #${id} marked as ${status}.`);
    await load(query);
  }

  async function approveLead(id: number) {
    setErr("");
    setMsg("");
    setApprovingId(id);
    try {
      const res = await fetch(`/api/portal/leads/${id}/approve`, { method: "POST" });
      const d = await res.json();
      if (!res.ok) {
        setErr(d.error ?? "Could not approve application.");
        return;
      }
      setOnboardResult({
        leadId: id,
        cinemas: d.cinemas ?? [],
        accounts: d.accounts ?? [],
      });
      if (d.emailStatus && d.emailStatus.cinemaSent === false) {
        setErr(
          `Application #${id} was approved and onboarded, but the email to the cinema could not be sent: ${
            d.emailStatus.cinemaError || "check RESEND_API_KEY and EMAIL_FROM"
          }`
        );
      } else {
        setMsg(`Application #${id} approved, onboarded, and confirmation email sent.`);
      }
      await load(query);
    } finally {
      setApprovingId(null);
    }
  }

  async function toggleCinemaFlag(cinemaId: string, payload: { verified?: boolean; active?: boolean }) {
    setErr("");
    setMsg("");
    const res = await fetch("/api/portal/cinemas", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cinemaId, ...payload }),
    });
    const d = await res.json();
    if (!res.ok) {
      setErr(d.error ?? "Could not update cinema.");
      return;
    }
    setMsg("Cinema status updated.");
    await load(query);
  }

  async function refundBooking(ref: string) {
    setErr("");
    setMsg("");
    const res = await fetch(`/api/portal/bookings/${encodeURIComponent(ref)}/refund`, {
      method: "POST",
    });
    const d = await res.json();
    if (!res.ok) {
      setErr(d.error ?? "Could not refund booking.");
      return;
    }
    setMsg(`Booking ${ref} refunded.`);
    await load(query);
  }

  async function togglePromo(code: string, active: boolean) {
    setErr("");
    const res = await fetch("/api/portal/promos", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, active }),
    });
    if (res.ok) await load(query);
  }

  async function addStaff(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setMsg("");
    const res = await fetch("/api/portal/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(staffForm),
    });
    const d = await res.json();
    if (!res.ok) {
      setErr(d.error ?? "Could not save staff account.");
      return;
    }
    setStaffForm({ name: "", email: "", role: "admin", cinemaId: "", password: "" });
    setMsg("Staff account saved.");
    await load(query);
  }

  async function removeStaff(id: number) {
    setErr("");
    const res = await fetch("/api/portal/staff", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    const d = await res.json();
    if (!res.ok) {
      setErr(d.error ?? "Could not remove staff user.");
      return;
    }
    await load(query);
  }

  if (loading) return <p className="text-white/60">Loading platform data...</p>;
  if (!data) return <p className="text-gold">{err || "Could not load Owner Console."}</p>;

  const { totals } = data;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Platform Control Center</h1>
          <p className="text-sm text-white/60">
            Monitor all cinemas, bookings, platform fees, partner verifications, and system settings.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              data.paymentMode === "paystack"
                ? "bg-emerald-500/15 text-emerald-300"
                : "bg-gold/15 text-gold"
            }`}
          >
            Payments: {data.paymentMode === "paystack" ? "Live Paystack" : "Demo Mode"}
          </span>
          <button type="button" onClick={() => void load(query)} className="btn-ghost text-xs">
            Refresh
          </button>
        </div>
      </div>

      {err && <p className="rounded-xl border border-gold/40 bg-gold/10 p-3 text-sm text-gold">{err}</p>}
      {msg && (
        <p className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">
          {msg}
        </p>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="glass rounded-2xl p-5">
          <p className="text-xs uppercase tracking-wider text-white/55">Gross Ticket Sales</p>
          <p className="mt-1 font-display text-2xl font-bold text-white">
            {formatNaira(totals.grossSales)}
          </p>
          <p className="mt-1 text-xs text-white/50">{totals.paidBookings} paid bookings</p>
        </div>
        <div className="glass rounded-2xl p-5">
          <p className="text-xs uppercase tracking-wider text-white/55">SeatNaija Platform Fees</p>
          <p className="mt-1 font-display text-2xl font-bold text-gold">
            {formatNaira(totals.platformFees)}
          </p>
          <p className="mt-1 text-xs text-white/50">
            Discounts: {formatNaira(totals.totalDiscounts)}
          </p>
        </div>
        <div className="glass rounded-2xl p-5">
          <p className="text-xs uppercase tracking-wider text-white/55">Tickets &amp; Check-Ins</p>
          <p className="mt-1 font-display text-2xl font-bold text-white">{totals.paidTickets}</p>
          <p className="mt-1 text-xs text-white/50">
            {totals.checkedInTickets} checked in · {totals.refundedBookings} refunded
          </p>
        </div>
        <div className="glass rounded-2xl p-5">
          <p className="text-xs uppercase tracking-wider text-white/55">Cinemas &amp; Requests</p>
          <p className="mt-1 font-display text-2xl font-bold text-white">
            {totals.activeCinemas} / {totals.totalCinemas}
          </p>
          <p className="mt-1 text-xs text-white/50">
            {totals.pendingLeads} pending partner application(s)
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "leads" as const, label: `Partner Applications (${data.leads.length})` },
          { id: "cinemas" as const, label: `Cinemas & Payouts (${data.cinemas.length})` },
          { id: "bookings" as const, label: `Bookings & Refunds (${data.bookings.length})` },
          { id: "controls" as const, label: "Promos, Movies & Staff" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`chip ${tab === t.id ? "chip-active" : ""}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Partner Applications */}
      {tab === "leads" && (
        <div className="glass space-y-4 rounded-3xl p-6">
          <h2 className="font-display text-xl font-bold">Partner Verification &amp; Onboarding</h2>

          {onboardResult && (
            <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-4 text-xs text-white/90">
              <div className="flex items-center justify-between gap-2">
                <p className="font-bold text-emerald-300">
                  Application #{onboardResult.leadId} onboarded!
                </p>
                <button
                  type="button"
                  onClick={() => setOnboardResult(null)}
                  className="text-white/60 underline hover:text-white"
                >
                  Dismiss
                </button>
              </div>
              {onboardResult.cinemas.length > 0 && (
                <p className="mt-1">
                  Created cinema(s):{" "}
                  {onboardResult.cinemas.map((c) => `${c.name} (${c.id})`).join(", ")}
                </p>
              )}
              {onboardResult.accounts.length > 0 && (
                <div className="mt-2">
                  <p className="font-semibold text-white">Generated portal logins:</p>
                  <ul className="mt-1 space-y-0.5 font-mono">
                    {onboardResult.accounts.map((a, idx) => (
                      <li key={idx}>
                        [{a.role}] {a.email} · Password: {a.tempPassword}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {data.leads.length === 0 && <p className="text-sm text-white/55">No applications yet.</p>}

          <div className="space-y-3">
            {data.leads.map((l) => (
              <div key={l.id} className="rounded-2xl border border-white/10 bg-white/5 p-4 text-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-bold text-white">
                      #{l.id} · {l.registered_business_name || l.cinema}
                      {l.city ? ` (${l.area ? `${l.area}, ` : ""}${l.city})` : ""}
                    </p>
                    <p className="text-xs text-white/65">
                      Contact: {l.name} · {l.phone} {l.email ? `· ${l.email}` : ""}
                      {l.cac_number ? ` · CAC: ${l.cac_number}` : ""}
                      {l.halls_count ? ` · ${l.halls_count} hall(s)` : ""}
                    </p>
                    <p className="text-xs text-white/40">
                      {l.created_at ? new Date(l.created_at).toLocaleString("en-NG") : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {l.status !== "onboarded" && (
                      <button
                        type="button"
                        disabled={approvingId === l.id}
                        onClick={() => void approveLead(l.id)}
                        className="rounded-lg bg-gold px-3 py-1.5 text-xs font-bold text-ink hover:bg-gold/90 disabled:opacity-50"
                      >
                        {approvingId === l.id ? "Onboarding..." : "Approve & Onboard"}
                      </button>
                    )}
                    <select
                      aria-label={`Status for application ${l.id}`}
                      className="field w-auto text-xs"
                      value={l.status}
                      disabled={approvingId === l.id}
                      onChange={(e) => void updateLeadStatus(l.id, e.target.value)}
                    >
                      {["new", "contacted", "onboarded", "archived"].map((st) => (
                        <option key={st} value={st} className="bg-ink text-white">
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {l.has_cac_certificate && (
                    <a
                      href={`/api/portal/leads/${l.id}/document?type=cac`}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg border border-gold/40 bg-gold/10 px-2.5 py-1 text-xs font-medium text-gold hover:bg-gold/20"
                    >
                      View CAC Certificate ({l.cac_certificate_name || "file"})
                    </a>
                  )}
                  {l.has_signed_agreement && (
                    <a
                      href={`/api/portal/leads/${l.id}/document?type=agreement`}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg border border-gold/40 bg-gold/10 px-2.5 py-1 text-xs font-medium text-gold hover:bg-gold/20"
                    >
                      View Signed Agreement ({l.signed_agreement_name || "file"})
                    </a>
                  )}
                </div>

                <details className="mt-3 rounded-xl border border-white/10 bg-black/20 p-3">
                  <summary className="cursor-pointer text-xs font-semibold text-gold">
                    View full verification details
                  </summary>
                  <div className="mt-3 grid gap-3 text-xs text-white/80 sm:grid-cols-2">
                    <div>
                      <p className="font-semibold text-white">Business &amp; Contacts</p>
                      <p>Business: {l.registered_business_name || l.cinema}</p>
                      <p>Phone/Email: {l.business_phone || "-"} · {l.business_email || "-"}</p>
                      <p>Owner: {l.owner_name || "-"} · {l.owner_phone || "-"} · {l.owner_email || "-"}</p>
                      <p>Main Contact: {l.name} · {l.phone} · {l.email}</p>
                      <p>
                        Signatory: {l.signatory_name || "-"} ({l.signatory_role || "-"}) ·{" "}
                        {l.signatory_phone || "-"} · {l.signatory_email || "-"}
                      </p>
                    </div>
                    <div>
                      <p className="font-semibold text-white">Bank &amp; Operations</p>
                      <p>Bank: {l.bank_name || "-"}</p>
                      <p>Account: {l.account_number || "-"} ({l.account_name || "-"})</p>
                      <p>Ticket Prices: {l.ticket_prices || "-"}</p>
                      <p>Usual Showtimes: {l.usual_showtimes || "-"}</p>
                      <p>Online Seats: {l.online_seats_allocation || "-"}</p>
                    </div>
                    {l.branches.length > 0 && (
                      <div className="sm:col-span-2">
                        <p className="font-semibold text-white">Branches ({l.branches.length})</p>
                        <ul className="mt-1 list-disc pl-4">
                          {l.branches.map((b, i) => (
                            <li key={i}>
                              {b.name} — {b.address}, {b.area}, {b.city}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {l.halls.length > 0 && (
                      <div className="sm:col-span-2">
                        <p className="font-semibold text-white">Halls ({l.halls.length})</p>
                        <ul className="mt-1 list-disc pl-4">
                          {l.halls.map((h, i) => (
                            <li key={i}>
                              {h.branchName ? `${h.branchName} · ` : ""}{h.name}: {h.totalSeats} seats ·
                              Rows {h.rows} ({h.seatsPerRow}/row) · VIP: {h.vipRows || "None"} · Aisles:{" "}
                              {h.aisles || "None"}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {l.scanners.length > 0 && (
                      <div className="sm:col-span-2">
                        <p className="font-semibold text-white">Scanning Staff ({l.scanners.length})</p>
                        <ul className="mt-1 list-disc pl-4">
                          {l.scanners.map((s, i) => (
                            <li key={i}>
                              {s.name} — {s.email} · {s.phone}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </details>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: All Cinemas & Payouts */}
      {tab === "cinemas" && (
        <div className="glass space-y-4 rounded-3xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold">All Cinemas on SeatNaija</h2>
            <Link href="/portal/manage" className="text-xs text-gold underline">
              Add / edit cinema details in Settings →
            </Link>
          </div>
          <div className="space-y-3">
            {data.cinemas.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/5 p-4 text-sm"
              >
                <div>
                  <p className="font-bold text-white">
                    {c.name}{" "}
                    <span className="text-xs font-normal text-white/55">
                      ({c.area}, {c.city}) · {c.hallsCount} halls
                    </span>
                  </p>
                  <p className="text-xs text-white/65">
                    Sales: {formatNaira(c.grossSales)} · Fees: {formatNaira(c.platformFees)} ·{" "}
                    {c.paidBookings} bookings
                  </p>
                  <p className="text-xs text-white/50">
                    {c.cacNumber ? `CAC: ${c.cacNumber} · ` : ""}
                    Bank: {c.bankName || "Not set"} {c.accountNumber ? `(${c.accountNumber})` : ""} ·
                    Subaccount: {c.paystackSubaccount || "Not linked"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void toggleCinemaFlag(c.id, { verified: !c.verified })}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                      c.verified
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-gold/20 text-gold"
                    }`}
                  >
                    {c.verified ? "Verified" : "Verify"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleCinemaFlag(c.id, { active: !c.active })}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                      c.active
                        ? "bg-white/10 text-white hover:bg-white/20"
                        : "bg-red-500/20 text-red-300"
                    }`}
                  >
                    {c.active ? "Active (Suspend)" : "Suspended (Activate)"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: Global Bookings & Refunds */}
      {tab === "bookings" && (
        <div className="glass space-y-4 rounded-3xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl font-bold">Global Bookings &amp; Refunds</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void load(query);
              }}
              className="flex gap-2"
            >
              <input
                type="search"
                className="field w-64 text-xs"
                placeholder="Search ref, name, email, cinema..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <button type="submit" className="btn-primary text-xs">
                Search
              </button>
            </form>
          </div>

          <div className="space-y-2.5">
            {data.bookings.length === 0 && <p className="text-sm text-white/55">No bookings found.</p>}
            {data.bookings.map((b) => (
              <div
                key={b.ref}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 p-3.5 text-sm"
              >
                <div>
                  <p className="font-bold text-white">
                    {b.ref} · {b.movieTitle}{" "}
                    <span className="text-xs font-normal text-white/60">
                      @ {b.cinemaName} ({b.hall})
                    </span>
                  </p>
                  <p className="text-xs text-white/65">
                    {b.name} · {b.phone} · {b.email} · Seats: {b.seats.join(", ")} ·{" "}
                    {b.dateLabel} {b.time}
                  </p>
                  <p className="text-xs text-white/50">
                    Total: {formatNaira(b.total)} (Fee: {formatNaira(b.fee)}) · {b.paymentMethod} ·{" "}
                    Status: <span className="text-gold">{b.status}</span>
                    {b.checkedInAt ? " · Checked in" : ""}
                  </p>
                </div>
                {b.status === "paid" && (
                  <button
                    type="button"
                    onClick={() => void refundBooking(b.ref)}
                    className="btn-ghost text-xs"
                  >
                    Refund
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: Promos, Movies & Staff */}
      {tab === "controls" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="glass space-y-4 rounded-3xl p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold">Promo Codes</h2>
              <Link href="/portal/schedule" className="text-xs text-gold underline">
                Manage Movies &amp; Showtimes ({totals.totalMovies}) →
              </Link>
            </div>
            <div className="space-y-2">
              {data.promos.map((p) => (
                <div
                  key={p.code}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 p-3 text-sm"
                >
                  <div>
                    <p className="font-mono font-bold text-gold">{p.code}</p>
                    <p className="text-xs text-white/60">
                      {p.description} · {p.usesCount} uses
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void togglePromo(p.code, !p.active)}
                    className="btn-ghost text-xs"
                  >
                    {p.active ? "Disable" : "Enable"}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="glass space-y-4 rounded-3xl p-6">
            <h2 className="font-display text-xl font-bold">Staff &amp; Admin Accounts</h2>
            <form onSubmit={addStaff} className="space-y-2.5 rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  required
                  className="field text-xs"
                  placeholder="Full name"
                  value={staffForm.name}
                  onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
                />
                <input
                  required
                  type="email"
                  className="field text-xs"
                  placeholder="Email"
                  value={staffForm.email}
                  onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                />
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <select
                  className="field text-xs"
                  value={staffForm.role}
                  onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })}
                >
                  <option value="admin" className="bg-ink text-white">admin</option>
                  <option value="cinema" className="bg-ink text-white">cinema</option>
                </select>
                {staffForm.role === "cinema" && (
                  <select
                    className="field text-xs"
                    value={staffForm.cinemaId}
                    onChange={(e) => setStaffForm({ ...staffForm, cinemaId: e.target.value })}
                  >
                    <option value="" className="bg-ink text-white">Select cinema</option>
                    {data.cinemas.map((c) => (
                      <option key={c.id} value={c.id} className="bg-ink text-white">
                        {c.name}
                      </option>
                    ))}
                  </select>
                )}
                <input
                  required
                  type="password"
                  minLength={8}
                  className="field text-xs"
                  placeholder="Password (8+ chars)"
                  value={staffForm.password}
                  onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
                />
              </div>
              <button type="submit" className="btn-primary text-xs">
                Create / Update Staff
              </button>
            </form>

            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {data.staffUsers.map((u) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 p-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-white">
                      {u.name} <span className="text-white/50">({u.email})</span>
                    </p>
                    <p className="text-white/50">
                      Role: <span className="text-gold">{u.role}</span>
                      {u.cinemaId ? ` · ${u.cinemaId}` : ""}
                      {u.isOwner ? " · Owner" : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void removeStaff(u.id)}
                    className="text-white/60 underline hover:text-white"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
