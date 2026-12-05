import { movies } from "@/data/movies";
import { cinemas, cities } from "@/data/cinemas";
import { showtimes } from "@/data/showtimes";

export const getMovie = (id: string) => movies.find((m) => m.id === id);
export const getCinema = (id: string) => cinemas.find((c) => c.id === id);
export const getShowtime = (id: string) => showtimes.find((s) => s.id === id);
export const getCity = (slug: string) => cities.find((c) => c.slug === slug);
export const getShowtimesForMovie = (movieId: string) =>
  showtimes.filter((s) => s.movieId === movieId);
export const getShowtimesForCinema = (cinemaId: string) =>
  showtimes.filter((s) => s.cinemaId === cinemaId);
export const getCinemasByCity = (slug: string) =>
  cinemas.filter((c) => c.citySlug === slug);
