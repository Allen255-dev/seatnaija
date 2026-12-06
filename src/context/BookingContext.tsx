"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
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

export function BookingProvider({ children }: { children: ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [booking, setBooking] = useState<Booking>(null);
  const [ticketRefs, setTicketRefs] = useState<string[]>([]);

  useEffect(() => {
    try {
      const b = sessionStorage.getItem(BOOKING_KEY);
      if (b) setBooking(JSON.parse(b));
      const r = localStorage.getItem(REFS_KEY);
      if (r) setTicketRefs(JSON.parse(r));
    } catch {}
    setHydrated(true);
  }, []);

  const startBooking = useCallback(
    (showtimeId: string, seats: string[], expiresAt: number) => {
      const b = { showtimeId, seats, expiresAt };
      setBooking(b);
      try {
        sessionStorage.setItem(BOOKING_KEY, JSON.stringify(b));
      } catch {}
    },
    []
  );

  const clearBooking = useCallback(() => {
    setBooking(null);
    try {
      sessionStorage.removeItem(BOOKING_KEY);
    } catch {}
  }, []);

  const addTicketRef = useCallback((ref: string) => {
    setTicketRefs((cur) => {
      const next = [ref, ...cur.filter((r) => r !== ref)];
      try {
        localStorage.setItem(REFS_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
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
