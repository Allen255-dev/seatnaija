"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { portalFetch } from "@/lib/portalClient";

type Guest = { ref: string; name: string; phone: string; seats: string[]; checkedInAt: number | null };
type Data = {
  show: { movie: string; time: string; hall: string; format: string; capacity: number };
  guests: Guest[];
};

export default function GuestListPage() {
  const { showtimeId } = useParams<{ showtimeId: string }>();
  const [data, setData] = useState<Data | null>(null);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    portalFetch(`/api/portal/guests?showtime=${encodeURIComponent(showtimeId)}`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error ?? "Could not load the guest list.");
        setData(d);
      })
      .catch((e) => {
        if (e instanceof Error && e.message !== "unauthorized") setError(e.message);
      });
  }, [showtimeId]);

  if (error) return <p className="rounded-xl border border-gold/40 bg-gold/10 p-4 text-sm text-gold">{error}</p>;
  if (!data) return <p className="text-white/60">Loading guest list...</p>;

  const term = q.trim().toLowerCase();
  const list = data.guests.filter(
    (g) =>
      !term ||
      g.name.toLowerCase().includes(term) ||
      g.phone.replace(/\D/g, "").includes(term.replace(/\D/g, "") || "~") ||
      g.ref.toLowerCase().includes(term)
  );
  const seats = data.guests.reduce((n, g) => n + g.seats.length, 0);
  const inside = data.guests.filter((g) => g.checkedInAt).reduce((n, g) => n + g.seats.length, 0);

  return (
    <div>
      <Link href="/portal" className="text-sm font-semibold text-brand hover:underline">
        Back to overview
      </Link>
      <h1 className="mt-3 text-3xl font-bold sm:text-4xl">{data.show.movie}</h1>
      <p className="text-white/55">
        {data.show.time}, {data.show.hall}, {data.show.format}
      </p>
      <p className="mt-3 text-sm">
        <span className="font-bold text-brand">{seats}</span> seats sold,{" "}
        <span className="font-bold text-gold">{inside}</span> checked in
      </p>

      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search by name, phone or ticket code"
        className="field mt-5"
      />

      <div className="mt-4 space-y-2">
        {list.length === 0 && <p className="text-white/55">No guests found.</p>}
        {list.map((g) => (
          <div key={g.ref} className="glass flex flex-wrap items-center justify-between gap-2 rounded-2xl p-4">
            <div>
              <p className="font-bold">{g.name}</p>
              <p className="text-sm text-white/55">{g.phone}</p>
              <p className="font-mono text-xs text-white/40">{g.ref}</p>
            </div>
            <div className="text-right">
              <p className="font-display text-lg font-bold">{g.seats.join(", ")}</p>
              {g.checkedInAt ? (
                <span className="rounded-full bg-brand/20 px-3 py-0.5 text-xs font-semibold text-brand">
                  Checked in{" "}
                  {new Date(g.checkedInAt).toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit" })}
                </span>
              ) : (
                <span className="rounded-full border border-white/15 px-3 py-0.5 text-xs text-white/60">
                  Not yet
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
