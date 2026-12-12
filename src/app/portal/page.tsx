"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { portalFetch } from "@/lib/portalClient";
import { formatNaira } from "@/utils/formatNaira";

type Show = {
  id: string;
  movie: string;
  time: string;
  hall: string;
  format: string;
  sold: number;
  checkedIn: number;
  capacity: number;
};
type Lead = { cinema: string; city: string; name: string; phone: string; email: string; created_at: number };
type Overview = {
  role: "admin" | "cinema";
  cinema: { id: string; name: string; city: string };
  cinemas: { id: string; name: string; city: string }[];
  totals: { tickets: number; sales: number; checkedIn: number };
  shows: Show[];
  leads: Lead[];
};

export default function PortalHome() {
  const [data, setData] = useState<Overview | null>(null);
  const [cinemaId, setCinemaId] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async (id: string) => {
    try {
      const res = await portalFetch(`/api/portal/overview${id ? `?cinema=${id}` : ""}`);
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "Could not load the dashboard.");
      setData(d);
      setCinemaId(d.cinema.id);
    } catch (e) {
      if (e instanceof Error && e.message !== "unauthorized") setError(e.message);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void load("");
    }, 0);
    return () => clearTimeout(t);
  }, [load]);

  if (error) {
    return <p className="rounded-xl border border-gold/40 bg-gold/10 p-4 text-sm text-gold">{error}</p>;
  }
  if (!data) return <p className="text-white/60">Loading your dashboard...</p>;

  const stats = [
    { label: "Tickets sold", value: String(data.totals.tickets) },
    { label: "Ticket sales", value: formatNaira(data.totals.sales) },
    { label: "Checked in", value: String(data.totals.checkedIn) },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold sm:text-4xl">{data.cinema.name}</h1>
          <p className="text-white/55">{data.cinema.city}</p>
        </div>
        <div className="flex items-center gap-3">
          {data.cinemas.length > 1 && (
            <select
              value={cinemaId}
              onChange={(e) => load(e.target.value)}
              aria-label="Choose cinema"
              className="field w-auto"
            >
              {data.cinemas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          <Link href="/portal/scan" className="btn-primary btn-sm">
            Scan tickets
          </Link>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label} className="glass rounded-2xl p-5">
            <p className="text-sm text-white/55">{s.label}</p>
            <p className="font-display mt-1 text-3xl font-bold">{s.value}</p>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-white/40">
        Ticket sales exclude the booking fee. Totals cover all days.
      </p>

      <h2 className="mt-10 text-2xl font-bold">Showing today</h2>
      <div className="mt-4 space-y-3">
        {data.shows.length === 0 && <p className="text-white/55">No shows today.</p>}
        {data.shows.map((s) => {
          const pct = Math.min(100, Math.round((s.sold / s.capacity) * 100));
          return (
            <Link
              key={s.id}
              href={`/portal/guests/${s.id}`}
              className="glass glass-hover block rounded-2xl p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-display text-lg font-bold">{s.movie}</p>
                  <p className="text-sm text-white/55">
                    {s.time}, {s.hall}, {s.format}
                  </p>
                </div>
                <div className="text-right text-sm">
                  <p>
                    <span className="font-bold text-brand">{s.sold}</span> sold of {s.capacity}
                  </p>
                  <p className="text-white/55">{s.checkedIn} checked in</p>
                </div>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
              </div>
            </Link>
          );
        })}
      </div>

      {data.role === "admin" && (
        <>
          <h2 className="mt-12 text-2xl font-bold">Cinema sign-up requests</h2>
          <div className="mt-4 space-y-3">
            {data.leads.length === 0 && <p className="text-white/55">No requests yet.</p>}
            {data.leads.map((l, i) => (
              <div key={i} className="glass rounded-2xl p-4 text-sm">
                <p className="font-bold">
                  {l.cinema}, {l.city}
                </p>
                <p className="text-white/65">
                  {l.name}, {l.phone}
                  {l.email ? `, ${l.email}` : ""}
                </p>
                <p className="text-xs text-white/40">
                  {new Date(l.created_at).toLocaleString("en-NG")}
                </p>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
