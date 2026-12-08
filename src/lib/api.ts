import {
  getCinema as dbGetCinema,
  getCity as dbGetCity,
  getMovie as dbGetMovie,
  getShowtime as dbGetShowtime,
  listCinemas,
  listCities,
  listMovies,
  listShowtimes,
} from "./catalogService";

export const getMovie = (id: string) => dbGetMovie(id);
export const getCinema = (id: string) => dbGetCinema(id);
export const getShowtime = (id: string) => dbGetShowtime(id);
export const getCity = (slug: string) => dbGetCity(slug);
export const getCities = () => listCities();
export const getMovies = (filters?: Parameters<typeof listMovies>[0]) => listMovies(filters);
export const getCinemas = (filters?: Parameters<typeof listCinemas>[0]) => listCinemas(filters);
export const getShowtimesForMovie = (movieId: string) => listShowtimes({ movieId });
export const getShowtimesForCinema = (cinemaId: string) => listShowtimes({ cinemaId });
export const getCinemasByCity = (slug: string) => listCinemas({ city: slug });
