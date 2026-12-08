import { NextResponse } from "next/server";
import { getStaff } from "@/lib/staffAuth";
import { createStaffUser, deleteStaffUser } from "@/lib/portalService";
import { noStore, readJson, safe } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return safe(async () => {
    const staff = await getStaff();
    if (!staff) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    const body = await readJson(req);
    const r = createStaffUser(staff, {
      name: body.name,
      email: body.email,
      role: body.role,
      cinemaId: body.cinemaId,
      password: body.password,
    });
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
    return NextResponse.json({ ok: true }, { status: 201, headers: noStore });
  });
}

export async function DELETE(req: Request) {
  return safe(async () => {
    const staff = await getStaff();
    if (!staff) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    const body = await readJson(req);
    const r = deleteStaffUser(staff, Number(body.id));
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
    return NextResponse.json({ ok: true }, { headers: noStore });
  });
}
