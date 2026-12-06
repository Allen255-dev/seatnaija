import { seatPrice } from "./seats";

export const FEE_PER_TICKET = 150;
export const HOLD_MS = 10 * 60 * 1000;

export function priceSeats(basePrice: number, seats: string[]) {
  const subtotal = seats.reduce((sum, s) => sum + seatPrice(basePrice, s), 0);
  const fee = seats.length * FEE_PER_TICKET;
  return { subtotal, fee, total: subtotal + fee };
}
