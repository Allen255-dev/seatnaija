import { NextResponse } from "next/server";
import { getStaff } from "@/lib/staffAuth";
import { upsertMovie } from "@/lib/portalService";
import { noStore, readJson, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return safe(async () => {
    const staff = await getStaff();
    if (!staff) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    const body = await readJson(req);
    const r = upsertMovie(staff, {
      id: body.id,
      title: body.title,
      genres: body.genres,
      duration: body.duration,
      rating: body.rating,
      language: body.language,
      synopsis: body.synopsis,
      status: body.status,
      posterUrl: body.posterUrl,
      director: body.director,
      cast: body.cast,
      tagline: body.tagline,
      trailerNote: body.trailerNote,
      featured: body.featured,
    });
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
    return NextResponse.json({ movie: r.movie }, { status: 201, headers: noStore });
  });
}
