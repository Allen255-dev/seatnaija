"use client";

import { ROWS, SEATS_PER_ROW, VIP_ROWS } from "@/lib/seats";

export default function SeatMap({
  takenSeats,
  selected,
  onToggle,
}: {
  takenSeats: Set<string>;
  selected: string[];
  onToggle: (id: string) => void;
}) {
  return (
    <div className="glass overflow-x-auto rounded-2xl p-5 sm:p-8">
      <div className="mx-auto min-w-[430px] max-w-xl">
        <div className="mx-auto h-2 w-4/5 rounded-full bg-gold shadow-[0_0_40px_10px_rgba(223,226,27,0.35)]" />
        <p className="mb-8 mt-3 text-center text-sm text-white/50">Screen</p>

        <div className="space-y-2">
          {ROWS.map((row) => (
            <div key={row} className="flex items-center justify-center gap-1.5">
              <span className="w-5 text-xs text-white/40">{row}</span>
              {Array.from({ length: SEATS_PER_ROW }, (_, i) => {
                const n = i + 1;
                const id = `${row}${n}`;
                const taken = takenSeats.has(id);
                const isSelected = selected.includes(id);
                const vip = VIP_ROWS.includes(row);
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={taken}
                    onClick={() => onToggle(id)}
                    aria-label={`Seat ${id}${taken ? " taken" : ""}`}
                    aria-pressed={isSelected}
                    className={`h-7 w-7 rounded-t-lg text-[10px] font-semibold transition ${
                      n === SEATS_PER_ROW / 2 ? "mr-4" : ""
                    } ${
                      taken
                        ? "cursor-not-allowed bg-white/5 text-white/20"
                        : isSelected
                        ? "bg-brand text-ink shadow-[0_0_16px_rgba(37,240,140,0.7)]"
                        : vip
                        ? "border border-gold/70 bg-gold/10 text-white/80 hover:bg-gold/40"
                        : "border border-white/15 bg-white/10 text-white/80 hover:bg-brand/50"
                    }`}
                  >
                    {n}
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap justify-center gap-5 text-xs text-white/60">
          <Legend className="border border-white/15 bg-white/10" label="Available" />
          <Legend className="bg-brand" label="Selected" />
          <Legend className="bg-white/5" label="Taken" />
          <Legend className="border border-gold/70 bg-gold/10" label="VIP, rows I and J" />
        </div>
      </div>
    </div>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-2">
      <span className={`inline-block h-4 w-4 rounded-t-md ${className}`} />
      {label}
    </span>
  );
}
