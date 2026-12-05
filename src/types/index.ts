export type Movie = {
  id: string;
  title: string;
  genres: string[];
  duration: number;
  rating: string;
  language: string;
  synopsis: string;
  status: "now-showing" | "coming-soon";
  gradient: string;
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
};

export type Showtime = {
  id: string;
  movieId: string;
  cinemaId: string;
  day: number; // 0 = today, 1 = tomorrow, 2 = day after
  time: string;
  hall: string;
  format: "2D" | "3D";
  price: number;
};

export type Ticket = {
  ref: string;
  movieTitle: string;
  cinemaName: string;
  city: string;
  hall: string;
  format: string;
  dateLabel: string;
  time: string;
  seats: string[];
  total: number;
  name: string;
  email: string;
  purchasedAt: string;
};
