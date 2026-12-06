import { notFound } from "next/navigation";
import { getCinema, getMovie, getShowtime } from "@/lib/api";
import BookingFlow from "@/components/booking/BookingFlow";

export default async function BookingPage({
  params,
}: {
  params: Promise<{ showtimeId: string }>;
}) {
  const { showtimeId } = await params;
  const showtime = getShowtime(showtimeId);
  if (!showtime) notFound();
  const movie = getMovie(showtime.movieId);
  const cinema = getCinema(showtime.cinemaId);
  if (!movie || !cinema) notFound();

  return <BookingFlow movie={movie} cinema={cinema} showtime={showtime} />;
}
