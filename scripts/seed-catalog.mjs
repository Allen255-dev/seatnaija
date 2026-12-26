import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

const CITIES = [
  { name: "Abuja", slug: "abuja" },
  { name: "Lagos", slug: "lagos" },
  { name: "Port Harcourt (Rivers)", slug: "port-harcourt" },
  { name: "Abia", slug: "abia" },
  { name: "Adamawa", slug: "adamawa" },
  { name: "Akwa Ibom", slug: "akwa-ibom" },
  { name: "Anambra", slug: "anambra" },
  { name: "Bauchi", slug: "bauchi" },
  { name: "Bayelsa", slug: "bayelsa" },
  { name: "Benue", slug: "benue" },
  { name: "Borno", slug: "borno" },
  { name: "Cross River", slug: "cross-river" },
  { name: "Delta", slug: "delta" },
  { name: "Ebonyi", slug: "ebonyi" },
  { name: "Edo", slug: "edo" },
  { name: "Ekiti", slug: "ekiti" },
  { name: "Enugu", slug: "enugu" },
  { name: "Gombe", slug: "gombe" },
  { name: "Imo", slug: "imo" },
  { name: "Jigawa", slug: "jigawa" },
  { name: "Kaduna", slug: "kaduna" },
  { name: "Kano", slug: "kano" },
  { name: "Katsina", slug: "katsina" },
  { name: "Kebbi", slug: "kebbi" },
  { name: "Kogi", slug: "kogi" },
  { name: "Kwara", slug: "kwara" },
  { name: "Nasarawa", slug: "nasarawa" },
  { name: "Niger", slug: "niger" },
  { name: "Ogun", slug: "ogun" },
  { name: "Ondo", slug: "ondo" },
  { name: "Osun", slug: "osun" },
  { name: "Oyo", slug: "oyo" },
  { name: "Plateau", slug: "plateau" },
  { name: "Sokoto", slug: "sokoto" },
  { name: "Taraba", slug: "taraba" },
  { name: "Yobe", slug: "yobe" },
  { name: "Zamfara", slug: "zamfara" },
];

const CINEMAS = [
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
    hallsCount: 3,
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
    hallsCount: 3,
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
    hallsCount: 4,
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
    hallsCount: 3,
  },
  {
    id: "silverbird-jabi-lake-mall",
    name: "Silverbird Cinemas Jabi Lake Mall",
    city: "Abuja",
    citySlug: "abuja",
    area: "Jabi",
    address: "1265A Bala Sokoto Way, Jabi District, Abuja",
    amenities: ["Popcorn and drink included"],
    basePrice: 9500,
    gradient: "from-brand to-ink",
    hallsCount: 4,
  },
  {
    id: "genesis-deluxe-ceddi-plaza",
    name: "Genesis Deluxe Cinemas Ceddi Plaza",
    city: "Abuja",
    citySlug: "abuja",
    area: "Gudu",
    address: "24 Lateef Jakande Crescent, CBN Housing Estate Apo, Gudu, Abuja",
    amenities: ["3D screenings"],
    basePrice: 5000,
    gradient: "from-gold to-ink",
    hallsCount: 3,
  },
];

const MOVIES = [
  {
    id: "lagos-nights",
    title: "Lagos Nights",
    genres: ["Drama", "Crime"],
    duration: 118,
    rating: "15",
    language: "English",
    synopsis: "A taxi driver gets pulled into a high-stakes night across Lagos.",
    status: "now-showing",
    gradient: "from-gold via-brand/50 to-ink",
    director: "Tunde Babalola",
    cast: ["Chidi Mokeme", "Bimbo Ademoye", "Deyemi Okanlawon"],
    tagline: "One fare. Twelve hours. Nowhere to hide.",
    trailerNote: "Shot on location across Third Mainland Bridge, Victoria Island, and Yaba after midnight.",
    featured: 1,
  },
  {
    id: "jollof-wars",
    title: "Jollof Wars",
    genres: ["Comedy"],
    duration: 102,
    rating: "PG",
    language: "English / Pidgin",
    synopsis: "Two rival families battle it out for the best party jollof.",
    status: "now-showing",
    gradient: "from-gold to-ink",
    director: "Kemi Adesanya",
    cast: ["Funke Akindele", "Broda Shaggi", "Toyin Abraham"],
    tagline: "Smoke, spice, and family pride on the line.",
    trailerNote: "Nigeria's biggest culinary comedy showdown—bring an appetite.",
    featured: 1,
  },
  {
    id: "abuja-heist",
    title: "The Abuja Heist",
    genres: ["Action", "Thriller"],
    duration: 126,
    rating: "15",
    language: "English",
    synopsis: "A crew plans the biggest robbery the capital has ever seen.",
    status: "now-showing",
    gradient: "from-brand to-ink",
    director: "Jade Osiberu",
    cast: ["Ramsey Nouah", "Adesua Etomi", "Timini Egbuson"],
    tagline: "Every vault has a flaw. Every crew has a clock.",
    trailerNote: "Mixed in Dolby Atmos for 3D and premium large-format screens.",
    featured: 1,
  },
  {
    id: "owambe",
    title: "Owambe",
    genres: ["Romance", "Comedy"],
    duration: 109,
    rating: "PG",
    language: "English / Yoruba",
    synopsis: "A wedding weekend where everything that can go wrong does.",
    status: "now-showing",
    gradient: "from-brand via-gold/60 to-ink",
    director: "Niyi Akinmolayan",
    cast: ["Lateef Adedimeji", "Ini Edo", "Falz"],
    tagline: "Saturday is for love, gele, and glorious chaos.",
    trailerNote: "A musical rom-com celebrating Lagos weekend culture in full colour.",
    featured: 0,
  },
  {
    id: "niger-delta-rising",
    title: "Niger Delta Rising",
    genres: ["Drama"],
    duration: 134,
    rating: "12",
    language: "English",
    synopsis: "A young engineer returns home to fight for her community.",
    status: "coming-soon",
    gradient: "from-brand/80 via-ink to-gold/40",
    director: "Izu Ojukwu",
    cast: ["Meg Otanwa", "Richard Mofe-Damijo", "Uzor Arukwe"],
    tagline: "When the creeks remember, courage speaks.",
    trailerNote: "Official festival selection. Advance bookings open soon.",
    featured: 0,
  },
  {
    id: "danfo",
    title: "Danfo",
    genres: ["Comedy", "Adventure"],
    duration: 97,
    rating: "PG",
    language: "English / Pidgin",
    synopsis: "One bus, one route, and a very long day in the city.",
    status: "coming-soon",
    gradient: "from-gold/90 via-brand/30 to-ink",
    director: "Kunle Afolayan",
    cast: ["Odunlade Adekola", "Bisola Aiyeola", "Ayo Makun"],
    tagline: "CMS to Oshodi—no refunds on the adventure.",
    trailerNote: "Buckle up for a nonstop Lagos rush-hour ride coming to cinemas.",
    featured: 0,
  },
];

const PROMOS = [
  {
    code: "WELCOME10",
    description: "10% off your first online booking (up to ₦2,000)",
    discountType: "percent",
    discountValue: 10,
    minSubtotal: 4000,
    maxDiscount: 2000,
  },
  {
    code: "NAIJA1000",
    description: "₦1,000 off orders of ₦8,000 or more",
    discountType: "flat",
    discountValue: 1000,
    minSubtotal: 8000,
    maxDiscount: 1000,
  },
];

function lagosIsoDate(offset = 0) {
  const lagosDateStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const [y, m, d] = lagosDateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + offset)).toISOString().slice(0, 10);
}

const dataDir = path.join(process.cwd(), "data");
fs.mkdirSync(dataDir, { recursive: true });
const db = new DatabaseSync(path.join(dataDir, "seatnaija.db"));
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA busy_timeout = 5000;
`);

const now = Date.now();

const insertCity = db.prepare(
  `INSERT INTO cities (slug, name, sort_order) VALUES (?, ?, ?)
   ON CONFLICT(slug) DO UPDATE SET name = excluded.name, sort_order = excluded.sort_order`
);
CITIES.forEach((c, i) => insertCity.run(c.slug, c.name, i));

const insertCinema = db.prepare(
  `INSERT OR IGNORE INTO cinemas
    (id, name, city, city_slug, area, address, amenities, base_price, gradient, halls_count, active, created_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
);
for (const c of CINEMAS) {
  insertCinema.run(
    c.id,
    c.name,
    c.city,
    c.citySlug,
    c.area,
    c.address,
    JSON.stringify(c.amenities),
    c.basePrice,
    c.gradient,
    c.hallsCount,
    now
  );
}

const insertMovie = db.prepare(
  `INSERT OR IGNORE INTO movies
    (id, title, genres, duration, rating, language, synopsis, status, gradient, director, cast_list, tagline, trailer_note, featured, created_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
);
for (const m of MOVIES) {
  insertMovie.run(
    m.id,
    m.title,
    JSON.stringify(m.genres),
    m.duration,
    m.rating,
    m.language,
    m.synopsis,
    m.status,
    m.gradient,
    m.director,
    JSON.stringify(m.cast),
    m.tagline,
    m.trailerNote,
    m.featured,
    now
  );
}

const TIMES = ["13:00", "16:15", "19:30", "21:45"];
const DAYS = [0, 1, 2];
const nowShowing = MOVIES.filter((m) => m.status === "now-showing");
const insertShowtime = db.prepare(
  `INSERT OR IGNORE INTO showtimes
    (id, movie_id, cinema_id, day, show_date, time, hall, format, price, active, is_template, created_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?)`
);
let showtimeInserts = 0;
CINEMAS.forEach((cinema, ci) => {
  nowShowing.forEach((movie, mi) => {
    if ((mi + ci) % 3 === 0) return;
    const is3D = movie.genres.includes("Action");
    DAYS.forEach((day) => {
      const showDate = lagosIsoDate(day);
      TIMES.forEach((time, ti) => {
        if ((mi + ti + day) % 4 === 3) return;
        const id = `${cinema.id}__${movie.id}__${showDate}__${ti}`;
        const res = insertShowtime.run(
          id,
          movie.id,
          cinema.id,
          day,
          showDate,
          time,
          `Hall ${((mi + ti) % 3) + 1}`,
          is3D ? "3D" : "2D",
          cinema.basePrice + (is3D ? 1000 : 0),
          now
        );
        showtimeInserts += Number(res.changes ?? 0);
      });
    });
  });
});

const insertPromo = db.prepare(
  `INSERT OR IGNORE INTO promo_codes
    (code, description, discount_type, discount_value, min_subtotal, max_discount, active, uses_count)
   VALUES (?, ?, ?, ?, ?, ?, 1, 0)`
);
for (const p of PROMOS) {
  insertPromo.run(
    p.code,
    p.description,
    p.discountType,
    p.discountValue,
    p.minSubtotal,
    p.maxDiscount
  );
}

console.log(
  `Seed complete (new showtimes added: ${showtimeInserts}). Current counts:`,
  {
    cities: db.prepare("SELECT COUNT(*) AS n FROM cities").get().n,
    cinemas: db.prepare("SELECT COUNT(*) AS n FROM cinemas").get().n,
    movies: db.prepare("SELECT COUNT(*) AS n FROM movies").get().n,
    showtimes: db.prepare("SELECT COUNT(*) AS n FROM showtimes").get().n,
    promoCodes: db.prepare("SELECT COUNT(*) AS n FROM promo_codes").get().n,
  }
);
