export type MovieStatus = "now-showing" | "coming-soon";

export type Movie = {
  id: string;
  title: string;
  genres: string[];
  duration: number;
  rating: string;
  language: string;
  synopsis: string;
  status: MovieStatus;
  gradient: string;
  posterUrl?: string | null;
  director?: string | null;
  cast?: string[];
  tagline?: string | null;
  trailerNote?: string | null;
  featured?: boolean;
  uploadedByCinemaId?: string | null;
  uploadedByCinemaName?: string | null;
  cinemaNames?: string[];
};

export type City = {
  name: string;
  slug: string;
};

export type Cinema = {
  id: string;
  name: string;
  city: string;
  citySlug: string;
  area: string;
  address: string;
  amenities: string[];
  basePrice: number;
  gradient: string;
  hallsCount?: number;
  active?: boolean;
};

export type ShowtimeFormat = "2D" | "3D" | "IMAX";

export type Showtime = {
  id: string;
  movieId: string;
  cinemaId: string;
  day: number; // 0 = today, 1 = tomorrow, 2 = day after (or relative offset)
  showDate?: string; // YYYY-MM-DD in Africa/Lagos
  dateLabel?: string;
  time: string;
  hall: string;
  format: ShowtimeFormat;
  price: number;
  active?: boolean;
  seatsLeft?: number;
  capacity?: number;
};

export type Ticket = {
  ref: string;
  showtimeId?: string;
  movieTitle: string;
  cinemaName: string;
  city: string;
  hall: string;
  format: string;
  dateLabel: string;
  showDate?: string | null;
  time: string;
  seats: string[];
  subtotal?: number;
  fee?: number;
  discount?: number;
  promoCode?: string | null;
  total: number;
  name: string;
  email: string;
  phone?: string;
  paymentMethod?: string | null;
  purchasedAt: string;
  checkedInAt?: number | null;
  status?: string;
};

export type PartnerBranch = {
  name: string;
  city: string;
  area: string;
  address: string;
  mapsUrl?: string;
};

export type PartnerHall = {
  branchName: string;
  name: string;
  totalSeats: number;
  rows: string;
  seatsPerRow: number;
  vipRows: string;
  aisles: string;
};

export type PartnerScanner = {
  name: string;
  email: string;
  phone: string;
};

export type PartnerApplicationEmail = {
  leadId: number;
  registeredBusinessName: string;
  cacNumber: string;
  businessPhone: string;
  businessEmail: string;
  ownerName: string;
  ownerPhone: string;
  ownerEmail: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  signatoryName: string;
  signatoryRole: string;
  signatoryPhone: string;
  signatoryEmail: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  branches: PartnerBranch[];
  halls: PartnerHall[];
  ticketPrices: string;
  usualShowtimes: string;
  onlineSeatsAllocation: string;
  scanners: PartnerScanner[];
  cacCertificateName: string;
  signedAgreementName: string;
};
