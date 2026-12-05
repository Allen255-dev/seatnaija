import { Cinema } from "@/types";

export const cities = [
  { name: "Abuja", slug: "abuja" },
  { name: "Lagos", slug: "lagos" },
  { name: "Port Harcourt", slug: "port-harcourt" },
];

export const cinemas: Cinema[] = [
  {
    id: "grand-screen-jabi",
    name: "Grand Screen Jabi",
    city: "Abuja",
    citySlug: "abuja",
    area: "Jabi",
    address: "Jabi District, Abuja",
    amenities: ["Dolby Sound", "Parking", "Food Court"],
    basePrice: 5000,
    gradient: "from-brand to-ink",
  },
  {
    id: "unity-cinema-wuse",
    name: "Unity Cinema Wuse 2",
    city: "Abuja",
    citySlug: "abuja",
    area: "Wuse 2",
    address: "Wuse 2, Abuja",
    amenities: ["Recliner Seats", "Parking"],
    basePrice: 4500,
    gradient: "from-gold/80 to-ink",
  },
  {
    id: "palm-cinemas-lekki",
    name: "Palm Cinemas Lekki",
    city: "Lagos",
    citySlug: "lagos",
    area: "Lekki",
    address: "Lekki Phase 1, Lagos",
    amenities: ["VIP Lounge", "Dolby Sound", "Parking"],
    basePrice: 5500,
    gradient: "from-brand via-gold/50 to-ink",
  },
  {
    id: "harbour-cinemas-gra",
    name: "Harbour Cinemas GRA",
    city: "Port Harcourt",
    citySlug: "port-harcourt",
    area: "GRA",
    address: "Old GRA, Port Harcourt",
    amenities: ["Parking", "Snack Bar"],
    basePrice: 4500,
    gradient: "from-gold via-brand/40 to-ink",
  },
];
