import { listMovies } from "@/lib/catalogService";
import NavbarClient from "./NavbarClient";

export default function Navbar() {
  const top = listMovies({ status: "now-showing" }).slice(0, 5);
  return (
    <NavbarClient
      topMovies={top.map((m) => ({
        id: m.id,
        title: m.title,
      }))}
    />
  );
}
