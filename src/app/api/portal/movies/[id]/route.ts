import { NextResponse } from "next/server";
import { getStaff } from "@/lib/staffAuth";
import { getMovie } from "@/lib/catalogService";
import { upsertMovie } from "@/lib/portalService";
import { noStore, readJson, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return safe(async () => {
    const staff = await getStaff();
    if (!staff) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    const { id } = await ctx.params;
    const existing = getMovie(id);
    if (!existing) return NextResponse.json({ error: "Movie not found." }, { status: 404 });
    const body = await readJson(req);
    const r = upsertMovie(staff, {
      id,
      title: body.title ?? existing.title,
      genres: body.genres ?? existing.genres,
      duration: body.duration ?? existing.duration,
      rating: body.rating ?? existing.rating,
      language: body.language ?? existing.language,
      synopsis: body.synopsis ?? existing.synopsis,
      status: body.status ?? existing.status,
      posterUrl: body.posterUrl ?? existing.posterUrl,
      director: body.director ?? existing.director,
      cast: body.cast ?? existing.cast,
      tagline: body.tagline ?? existing.tagline,
      trailerNote: body.trailerNote ?? existing.trailerNote,
      featured: body.featured ?? existing.featured,
    });
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
    return NextResponse.json({ movie: r.movie }, { headers: noStore });
  });
}
