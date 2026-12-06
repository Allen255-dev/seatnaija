import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { readJson, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function POST(req: Request) {
  return safe(async () => {
    const b = await readJson(req);
    const cinema = clean(b.cinema, 100);
    const city = clean(b.city, 60);
    const name = clean(b.name, 80);
    const phone = clean(b.phone, 30);
    const email = clean(b.email, 120);

    if (cinema.length < 2 || city.length < 2 || name.length < 2) {
      return NextResponse.json(
        { error: "Fill in the cinema name, city and your name." },
        { status: 400 }
      );
    }
    if (phone.replace(/\D/g, "").length < 7) {
      return NextResponse.json({ error: "Enter a valid phone number." }, { status: 400 });
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }

    const db = getDb();
    db.exec(
      "CREATE TABLE IF NOT EXISTS cinema_leads (id INTEGER PRIMARY KEY AUTOINCREMENT, cinema TEXT, city TEXT, name TEXT, phone TEXT, email TEXT, created_at INTEGER)"
    );
    db.prepare(
      "INSERT INTO cinema_leads (cinema, city, name, phone, email, created_at) VALUES (?, ?, ?, ?, ?, ?)"
    ).run(cinema, city, name, phone, email, Date.now());

    return NextResponse.json({ ok: true }, { status: 201 });
  });
}
