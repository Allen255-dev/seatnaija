import { isVipSeat, seatPrice } from "./seats";

export const FEE_PER_TICKET = 1000;
export const MIN_COMPANY_SHARE_PER_TICKET = 500;
export const MIN_MONTHLY_SUBSCRIPTION = 25000;
export const HOLD_MS = 10 * 60 * 1000;

export function displayTicketPrice(basePrice: number) {
  return basePrice + FEE_PER_TICKET;
}

export function priceSeats(basePrice: number, seats: string[], discount = 0) {
  let standardCount = 0;
  let vipCount = 0;
  const subtotal = seats.reduce((sum, s) => {
    if (isVipSeat(s)) vipCount += 1;
    else standardCount += 1;
    return sum + seatPrice(basePrice, s);
  }, 0);
  const fee = seats.length * FEE_PER_TICKET;
  const appliedDiscount = Math.min(Math.max(0, Math.round(discount)), subtotal + fee);
  const total = Math.max(0, subtotal + fee - appliedDiscount);
  return {
    subtotal,
    fee,
    discount: appliedDiscount,
    total,
    standardCount,
    vipCount,
    standardPrice: basePrice,
    vipPrice: seatPrice(basePrice, "I1"),
  };
}
