"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import { Ticket } from "@/types";

type Booking = { showtimeId: string; seats: string[] } | null;

type BookingCtx = {
  hydrated: boolean;
  booking: Booking;
  tickets: Ticket[];
  startBooking: (showtimeId: string, seats: string[]) => void;
  clearBooking: () => void;
  addTicket: (ticket: Ticket) => void;
};

const Ctx = createContext<BookingCtx | null>(null);
const BOOKING_KEY = "seatnaija:booking";
const TICKETS_KEY = "seatnaija:tickets";

export function BookingProvider({ children }: { children: ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [booking, setBooking] = useState<Booking>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);

  useEffect(() => {
    try {
      const b = sessionStorage.getItem(BOOKING_KEY);
      if (b) setBooking(JSON.parse(b));
      const t = localStorage.getItem(TICKETS_KEY);
      if (t) setTickets(JSON.parse(t));
    } catch {}
    setHydrated(true);
  }, []);

  const startBooking = useCallback((showtimeId: string, seats: string[]) => {
    const b = { showtimeId, seats };
    setBooking(b);
    try {
      sessionStorage.setItem(BOOKING_KEY, JSON.stringify(b));
    } catch {}
  }, []);

  const clearBooking = useCallback(() => {
    setBooking(null);
    try {
      sessionStorage.removeItem(BOOKING_KEY);
    } catch {}
  }, []);

  const addTicket = useCallback(
    (ticket: Ticket) => {
      const next = [ticket, ...tickets];
      setTickets(next);
      try {
        localStorage.setItem(TICKETS_KEY, JSON.stringify(next));
      } catch {}
    },
    [tickets]
  );

  return (
    <Ctx.Provider
      value={{ hydrated, booking, tickets, startBooking, clearBooking, addTicket }}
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
