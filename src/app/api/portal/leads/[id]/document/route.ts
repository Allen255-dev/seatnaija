import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { noStore, safe } from "@/lib/http";
import { getStaff } from "@/lib/staffAuth";

export const dynamic = "force-dynamic";

const MIME_BY_EXT: Record<string, string> = {
  ".pdf": "application/pdf",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return safe(async () => {
    const staff = await getStaff();
    if (!staff) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    if (staff.role !== "admin") return NextResponse.json({ error: "Admin access required." }, { status: 403 });

    const { id } = await ctx.params;
    const sp = new URL(req.url).searchParams;
    const type = sp.get("type");
    if (type !== "cac" && type !== "agreement") {
      return NextResponse.json({ error: "Invalid document type." }, { status: 400 });
    }

    const row = getDb()
      .prepare(
        "SELECT cac_certificate_path, cac_certificate_name, signed_agreement_path, signed_agreement_name FROM cinema_leads WHERE id = ?"
      )
      .get(Number(id));

    if (!row) return NextResponse.json({ error: "Application not found." }, { status: 404 });

    const storedPath = String(
      type === "cac" ? row.cac_certificate_path ?? "" : row.signed_agreement_path ?? ""
    );
    const originalName = String(
      type === "cac" ? row.cac_certificate_name ?? "cac-certificate" : row.signed_agreement_name ?? "signed-agreement"
    );

    if (!storedPath) {
      return NextResponse.json({ error: "Document not uploaded for this application." }, { status: 404 });
    }

    const fullPath = path.join(process.cwd(), "data", "partner-docs", path.basename(storedPath));
    if (!fs.existsSync(fullPath)) {
      return NextResponse.json({ error: "Document file missing on disk." }, { status: 404 });
    }

    const ext = path.extname(fullPath).toLowerCase();
    const contentType = MIME_BY_EXT[ext] || "application/octet-stream";
    const bytes = fs.readFileSync(fullPath);
    const disposition = sp.get("download") === "1" ? "attachment" : "inline";

    return new NextResponse(bytes, {
      status: 200,
      headers: {
        ...noStore,
        "Content-Type": contentType,
        "Content-Disposition": `${disposition}; filename="${originalName.replace(/"/g, "")}"`,
      },
    });
  });
}
