"use client";

import {
  createContext,
  useCallback,
  useContext,
  useSyncExternalStore,
  ReactNode,
} from "react";

type Booking = { showtimeId: string; seats: string[]; expiresAt: number } | null;

type BookingCtx = {
  hydrated: boolean;
  booking: Booking;
  ticketRefs: string[];
  startBooking: (showtimeId: string, seats: string[], expiresAt: number) => void;
  clearBooking: () => void;
  addTicketRef: (ref: string) => void;
};

const Ctx = createContext<BookingCtx | null>(null);
const BOOKING_KEY = "seatnaija:booking";
const REFS_KEY = "seatnaija:ticketRefs";
const EMPTY_REFS: string[] = [];

const listeners = new Set<() => void>();
function emit() {
  for (const l of listeners) l();
}
function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === BOOKING_KEY || e.key === REFS_KEY) cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

let cachedBookingRaw: string | null = null;
let cachedBookingVal: Booking = null;
function getBookingSnapshot(): Booking {
  try {
    const raw = sessionStorage.getItem(BOOKING_KEY);
    if (raw !== cachedBookingRaw) {
      cachedBookingRaw = raw;
      cachedBookingVal = raw ? (JSON.parse(raw) as Booking) : null;
    }
    return cachedBookingVal;
  } catch {
    return null;
  }
}

let cachedRefsRaw: string | null = null;
let cachedRefsVal: string[] = EMPTY_REFS;
function getRefsSnapshot(): string[] {
  try {
    const raw = localStorage.getItem(REFS_KEY);
    if (raw !== cachedRefsRaw) {
      cachedRefsRaw = raw;
      const parsed = raw ? JSON.parse(raw) : EMPTY_REFS;
      cachedRefsVal = Array.isArray(parsed) ? parsed : EMPTY_REFS;
    }
    return cachedRefsVal;
  } catch {
    return EMPTY_REFS;
  }
}

export function BookingProvider({ children }: { children: ReactNode }) {
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
  const booking = useSyncExternalStore(subscribe, getBookingSnapshot, () => null);
  const ticketRefs = useSyncExternalStore(subscribe, getRefsSnapshot, () => EMPTY_REFS);

  const startBooking = useCallback(
    (showtimeId: string, seats: string[], expiresAt: number) => {
      const b = { showtimeId, seats, expiresAt };
      try {
        const raw = JSON.stringify(b);
        sessionStorage.setItem(BOOKING_KEY, raw);
        cachedBookingRaw = raw;
        cachedBookingVal = b;
      } catch {}
      emit();
    },
    []
  );

  const clearBooking = useCallback(() => {
    try {
      sessionStorage.removeItem(BOOKING_KEY);
      cachedBookingRaw = null;
      cachedBookingVal = null;
    } catch {}
    emit();
  }, []);

  const addTicketRef = useCallback((ref: string) => {
    try {
      const cur = getRefsSnapshot();
      if (cur[0] === ref) return;
      const next = [ref, ...cur.filter((r) => r !== ref)];
      const raw = JSON.stringify(next);
      localStorage.setItem(REFS_KEY, raw);
      cachedRefsRaw = raw;
      cachedRefsVal = next;
    } catch {}
    emit();
  }, []);

  return (
    <Ctx.Provider
      value={{ hydrated, booking, ticketRefs, startBooking, clearBooking, addTicketRef }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useBooking() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useBooking must be used inside BookingProvider");
  return ctx;
}
