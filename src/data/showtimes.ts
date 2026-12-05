import { Showtime } from "@/types";
import { cinemas } from "./cinemas";
import { movies } from "./movies";

const TIMES = ["13:00", "16:15", "19:30", "21:45"];
const DAYS = [0, 1, 2];

const nowShowing = movies.filter((m) => m.status === "now-showing");
export const showtimes: Showtime[] = [];

cinemas.forEach((cinema, ci) => {
  nowShowing.forEach((movie, mi) => {
    if ((mi + ci) % 3 === 0) return;
    const is3D = movie.genres.includes("Action");
    DAYS.forEach((day) => {
      TIMES.forEach((time, ti) => {
        if ((mi + ti + day) % 4 === 3) return;
        showtimes.push({
          id: `${cinema.id}__${movie.id}__d${day}__${ti}`,
          movieId: movie.id,
          cinemaId: cinema.id,
          day,
          time,
          hall: `Hall ${((mi + ti) % 3) + 1}`,
          format: is3D ? "3D" : "2D",
          price: cinema.basePrice + (is3D ? 1000 : 0),
        });
      });
    });
  });
});
