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
  {
    // Real cinema. Address and price range come from public listings.
    // Showtimes on this site are SAMPLE data, not their real schedule.
    id: "silverbird-jabi-lake-mall",
    name: "Silverbird Cinemas Jabi Lake Mall",
    city: "Abuja",
    citySlug: "abuja",
    area: "Jabi",
    address: "1265A Bala Sokoto Way, Jabi District, Abuja",
    amenities: ["Popcorn and drink included"],
    basePrice: 9500,
    gradient: "from-brand to-ink",
  },
  {
    // Real cinema. Address from public listings. Price is a PLACEHOLDER.
    id: "genesis-deluxe-ceddi-plaza",
    name: "Genesis Deluxe Cinemas Ceddi Plaza",
    city: "Abuja",
    citySlug: "abuja",
    area: "Gudu",
    address: "24 Lateef Jakande Crescent, CBN Housing Estate Apo, Gudu, Abuja",
    amenities: ["3D screenings"],
    basePrice: 5000,
    gradient: "from-gold to-ink",
  },
];
