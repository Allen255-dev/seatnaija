import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import {
  HALL_CAPACITY,
  MAX_SEATS,
  ROWS,
  SEATS_PER_ROW,
  VIP_ROWS,
  isVipSeat,
  seatPrice,
  sortSeats,
} from "../src/lib/seats.ts";
import {
  dayOffsetFromIso,
  formatIsoDate,
  friendlyDayName,
  lagosIsoDate,
} from "../src/utils/dates.ts";
import { formatNaira } from "../src/utils/formatNaira.ts";

describe("seats", () => {
  it("keeps hall capacity consistent with rows and seats per row", () => {
    assert.equal(HALL_CAPACITY, ROWS.length * SEATS_PER_ROW);
    assert.equal(ROWS.length, 10);
    assert.equal(SEATS_PER_ROW, 12);
    assert.equal(MAX_SEATS, 8);
  });

  it("identifies VIP rows and applies 1.6x rounded pricing", () => {
    assert.deepEqual(VIP_ROWS, ["I", "J"]);
    assert.equal(isVipSeat("A1"), false);
    assert.equal(isVipSeat("H12"), false);
    assert.equal(isVipSeat("I1"), true);
    assert.equal(isVipSeat("J12"), true);

    assert.equal(seatPrice(5000, "A1"), 5000);
    assert.equal(seatPrice(5000, "I1"), 8000);
    assert.equal(seatPrice(4500, "J3"), 7200);
  });

  it("sorts seats by row letter then numeric column", () => {
    assert.deepEqual(
      sortSeats(["B10", "A2", "A12", "B2", "A1", "I10", "I2"]),
      ["A1", "A2", "A12", "B2", "B10", "I2", "I10"]
    );
  });
});

describe("dates", () => {
  it("returns valid YYYY-MM-DD dates in Africa/Lagos", () => {
    const today = lagosIsoDate(0);
    const tomorrow = lagosIsoDate(1);
    assert.match(today, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(tomorrow, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(dayOffsetFromIso(today), 0);
    assert.equal(dayOffsetFromIso(tomorrow), 1);
    assert.equal(dayOffsetFromIso(lagosIsoDate(-1)), -1);
  });

  it("formats friendly day labels and readable dates", () => {
    assert.equal(friendlyDayName(lagosIsoDate(0)), "Today");
    assert.equal(friendlyDayName(lagosIsoDate(1)), "Tomorrow");
    const future = lagosIsoDate(3);
    assert.equal(friendlyDayName(future), formatIsoDate(future));
  });
});

describe("formatNaira", () => {
  it("formats positive and zero amounts with the naira symbol", () => {
    const zero = formatNaira(0);
    const fiveK = formatNaira(5000);
    assert.ok(zero.includes("₦") && zero.includes("0"));
    assert.ok(fiveK.includes("₦") && fiveK.includes("5,000"));
  });
});

describe("paystack reference & signature format", () => {
  const REF_RE = /^SN-[A-Z0-9]{6,20}(\.[a-z0-9]{1,12})?$/;

  it("matches valid booking and payment references", () => {
    assert.equal(REF_RE.test("SN-ABC1234567"), true);
    assert.equal(REF_RE.test("SN-ABC1234567.m4xyz9"), true);
    assert.equal(REF_RE.test("BAD-123"), false);
    assert.equal(REF_RE.test("SN-12"), false);
  });

  it("computes deterministic HMAC-SHA512 webhook signatures", () => {
    const secret = "sk_test_example_secret";
    const body = JSON.stringify({ event: "charge.success", data: { reference: "SN-ABC12345.a1" } });
    const sig1 = createHmac("sha512", secret).update(body).digest("hex");
    const sig2 = createHmac("sha512", secret).update(body).digest("hex");
    assert.equal(sig1, sig2);
    assert.equal(sig1.length, 128);
  });
});

describe("seeded database integrity", () => {
  const dbPath = path.join(process.cwd(), "data", "seatnaija.db");

  it("has valid catalog tables and consistent showtime foreign references", {
    skip: !fs.existsSync(dbPath),
  }, () => {
    const db = new DatabaseSync(dbPath, { readOnly: true });
    const cities = Number(db.prepare("SELECT COUNT(*) AS n FROM cities").get().n);
    const cinemas = Number(db.prepare("SELECT COUNT(*) AS n FROM cinemas").get().n);
    const movies = Number(db.prepare("SELECT COUNT(*) AS n FROM movies").get().n);
    const showtimes = Number(db.prepare("SELECT COUNT(*) AS n FROM showtimes").get().n);

    assert.equal(cities, 37, "expected all 36 Nigerian states plus FCT Abuja");
    assert.ok(cinemas >= 1, "expected at least 1 cinema");
    assert.ok(movies >= 1, "expected at least 1 movie");
    assert.ok(showtimes >= 1, "expected at least 1 showtime");

    const orphanShowtimes = Number(
      db
        .prepare(
          `SELECT COUNT(*) AS n FROM showtimes s
           LEFT JOIN movies m ON m.id = s.movie_id
           LEFT JOIN cinemas c ON c.id = s.cinema_id
           WHERE m.id IS NULL OR c.id IS NULL`
        )
        .get().n
    );
    assert.equal(orphanShowtimes, 0, "showtimes should not reference missing movies or cinemas");

    const badPrices = Number(
      db.prepare("SELECT COUNT(*) AS n FROM showtimes WHERE price <= 0").get().n
    );
    assert.equal(badPrices, 0, "showtime prices must be positive");
  });
});
