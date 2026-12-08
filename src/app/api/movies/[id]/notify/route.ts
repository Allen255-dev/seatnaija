import { NextResponse } from "next/server";
import { subscribeMovieAlert } from "@/lib/catalogService";
import { readJson, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return safe(async () => {
    const { id } = await ctx.params;
    const body = await readJson(req);
    const r = subscribeMovieAlert({
      movieId: id,
      email: body.email,
      phone: body.phone,
      citySlug: body.citySlug,
    });
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
    return NextResponse.json({ ok: true }, { status: 201 });
  });
}
