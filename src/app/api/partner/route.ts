import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getRequestOrigin, sendPartnerOnboardingEmail } from "@/lib/email";
import { safe } from "@/lib/http";
import { clientIp, createRateLimiter } from "@/lib/rateLimit";
import type { PartnerBranch, PartnerHall, PartnerScanner } from "@/types";

export const dynamic = "force-dynamic";

const isPartnerLimited = createRateLimiter(10, 15 * 60 * 1000);
const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB per document
const ALLOWED_EXTS = new Set([".pdf", ".jpg", ".jpeg", ".png", ".webp"]);
const ALLOWED_MIMES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const isPhone = (v: string) => v.replace(/\D/g, "").length >= 7;

function parseJsonArray<T>(raw: FormDataEntryValue | null): T[] {
  if (typeof raw !== "string") return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function validateFile(file: FormDataEntryValue | null, label: string): File | NextResponse {
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: `Please upload the ${label}.` }, { status: 400 });
  }
  if (file.size > MAX_FILE_BYTES) {
    return NextResponse.json(
      { error: `${label} must be 10 MB or smaller.` },
      { status: 400 }
    );
  }
  const ext = path.extname(file.name).toLowerCase();
  if (!ALLOWED_EXTS.has(ext) && !ALLOWED_MIMES.has(file.type)) {
    return NextResponse.json(
      { error: `${label} must be a PDF, JPG, PNG, or WebP file.` },
      { status: 400 }
    );
  }
  return file;
}

async function savePartnerDoc(file: File, prefix: string): Promise<{ storedPath: string; originalName: string }> {
  const docsDir = path.join(process.cwd(), "data", "partner-docs");
  fs.mkdirSync(docsDir, { recursive: true });
  const ext = path.extname(file.name).toLowerCase();
  const safeExt = ALLOWED_EXTS.has(ext) ? ext : file.type === "application/pdf" ? ".pdf" : ".bin";
  const storedName = `${prefix}-${Date.now()}-${crypto.randomUUID()}${safeExt}`;
  const fullPath = path.join(docsDir, storedName);
  const buffer = Buffer.from(await file.arrayBuffer());
  fs.writeFileSync(fullPath, buffer);
  const originalName = path.basename(file.name).replace(/[^\w.\- ]+/g, "_").slice(0, 120) || storedName;
  return { storedPath: storedName, originalName };
}

export async function POST(req: Request) {
  return safe(async () => {
    if (isPartnerLimited(clientIp(req))) {
      return NextResponse.json(
        { error: "Too many submissions from this network. Please wait a few minutes and try again." },
        { status: 429 }
      );
    }

    const form = await req.formData();

    const registeredBusinessName = clean(form.get("registeredBusinessName"), 140);
    const cacNumber = clean(form.get("cacNumber"), 40).toUpperCase();
    const businessPhone = clean(form.get("businessPhone"), 30);
    const businessEmail = clean(form.get("businessEmail"), 120);

    const ownerName = clean(form.get("ownerName"), 100);
    const ownerPhone = clean(form.get("ownerPhone"), 30);
    const ownerEmail = clean(form.get("ownerEmail"), 120);

    const contactName = clean(form.get("contactName"), 100);
    const contactPhone = clean(form.get("contactPhone"), 30);
    const contactEmail = clean(form.get("contactEmail"), 120);

    const signatoryName = clean(form.get("signatoryName"), 100);
    const signatoryRole = clean(form.get("signatoryRole"), 80);
    const signatoryPhone = clean(form.get("signatoryPhone"), 30);
    const signatoryEmail = clean(form.get("signatoryEmail"), 120);

    const bankName = clean(form.get("bankName"), 100);
    const accountNumber = clean(form.get("accountNumber"), 20).replace(/\s+/g, "");
    const accountName = clean(form.get("accountName"), 140);

    const ticketPrices = clean(form.get("ticketPrices"), 500);
    const usualShowtimes = clean(form.get("usualShowtimes"), 500);
    const onlineSeatsAllocation = clean(form.get("onlineSeatsAllocation"), 300);

    if (registeredBusinessName.length < 2) {
      return NextResponse.json({ error: "Enter your registered business name." }, { status: 400 });
    }
    if (cacNumber.length < 4) {
      return NextResponse.json({ error: "Enter a valid CAC registration number." }, { status: 400 });
    }
    if (!isPhone(businessPhone) || !isEmail(businessEmail)) {
      return NextResponse.json({ error: "Enter a valid business phone number and email." }, { status: 400 });
    }
    if (ownerName.length < 2 || !isPhone(ownerPhone) || !isEmail(ownerEmail)) {
      return NextResponse.json({ error: "Enter the owner/director's name, phone, and email." }, { status: 400 });
    }
    if (contactName.length < 2 || !isPhone(contactPhone) || !isEmail(contactEmail)) {
      return NextResponse.json({ error: "Enter the main contact person's name, phone, and email." }, { status: 400 });
    }
    if (
      signatoryName.length < 2 ||
      signatoryRole.length < 2 ||
      !isPhone(signatoryPhone) ||
      !isEmail(signatoryEmail)
    ) {
      return NextResponse.json(
        { error: "Enter the authorized signatory's name, role, phone, and email." },
        { status: 400 }
      );
    }
    if (bankName.length < 2 || !/^\d{10}$/.test(accountNumber) || accountName.length < 2) {
      return NextResponse.json(
        { error: "Enter the bank name, 10-digit business account number, and account name." },
        { status: 400 }
      );
    }
    if (ticketPrices.length < 2 || usualShowtimes.length < 2 || onlineSeatsAllocation.length < 1) {
      return NextResponse.json(
        { error: "Provide your ticket prices, usual showtimes, and online seat allocation." },
        { status: 400 }
      );
    }

    const rawBranches = parseJsonArray<Record<string, unknown>>(form.get("branches"));
    const branches: PartnerBranch[] = rawBranches
      .map((b) => ({
        name: clean(b.name, 100),
        city: clean(b.city, 60),
        area: clean(b.area, 60),
        address: clean(b.address, 220),
        mapsUrl: clean(b.mapsUrl, 300),
      }))
      .filter((b) => b.name || b.address);

    if (
      branches.length === 0 ||
      branches.some((b) => b.name.length < 2 || b.city.length < 2 || b.area.length < 2 || b.address.length < 5)
    ) {
      return NextResponse.json(
        { error: "Add at least one cinema branch with cinema name, city, area, and full address." },
        { status: 400 }
      );
    }

    const rawHalls = parseJsonArray<Record<string, unknown>>(form.get("halls"));
    const halls: PartnerHall[] = rawHalls
      .map((h) => ({
        branchName: clean(h.branchName, 100) || branches[0].name,
        name: clean(h.name, 80),
        totalSeats: Math.round(Number(h.totalSeats)),
        rows: clean(h.rows, 60),
        seatsPerRow: Math.round(Number(h.seatsPerRow)),
        vipRows: clean(h.vipRows, 60),
        aisles: clean(h.aisles, 120),
      }))
      .filter((h) => h.name);

    if (
      halls.length === 0 ||
      halls.some(
        (h) =>
          h.name.length < 1 ||
          !Number.isFinite(h.totalSeats) ||
          h.totalSeats < 1 ||
          h.rows.length < 1 ||
          !Number.isFinite(h.seatsPerRow) ||
          h.seatsPerRow < 1
      )
    ) {
      return NextResponse.json(
        { error: "Add at least one hall with name, total seats, rows, and seats per row." },
        { status: 400 }
      );
    }

    const rawScanners = parseJsonArray<Record<string, unknown>>(form.get("scanners"));
    const scanners: PartnerScanner[] = rawScanners
      .map((s) => ({
        name: clean(s.name, 100),
        email: clean(s.email, 120),
        phone: clean(s.phone, 30),
      }))
      .filter((s) => s.name || s.email || s.phone);

    if (
      scanners.length === 0 ||
      scanners.some((s) => s.name.length < 2 || !isEmail(s.email) || !isPhone(s.phone))
    ) {
      return NextResponse.json(
        { error: "Add at least one door-scanning staff member with valid name, email, and phone." },
        { status: 400 }
      );
    }

    const cacFileOrErr = validateFile(form.get("cacCertificate"), "CAC certificate");
    if (cacFileOrErr instanceof NextResponse) return cacFileOrErr;
    const agreementFileOrErr = validateFile(form.get("signedAgreement"), "signed agreement");
    if (agreementFileOrErr instanceof NextResponse) return agreementFileOrErr;

    const cacDoc = await savePartnerDoc(cacFileOrErr, "cac");
    const agreementDoc = await savePartnerDoc(agreementFileOrErr, "agreement");

    const primaryBranch = branches[0];
    const now = Date.now();
    const db = getDb();

    const result = db
      .prepare(
        `INSERT INTO cinema_leads (
          cinema, city, area, address, cac_number, maps_url, halls_count,
          name, phone, email, status, created_at,
          registered_business_name, business_phone, business_email,
          owner_name, owner_phone, owner_email,
          signatory_name, signatory_role, signatory_phone, signatory_email,
          bank_name, account_number, account_name,
          ticket_prices, usual_showtimes, online_seats_allocation,
          branches_json, halls_json, scanners_json,
          cac_certificate_path, cac_certificate_name,
          signed_agreement_path, signed_agreement_name
        ) VALUES (
          ?, ?, ?, ?, ?, ?, ?,
          ?, ?, ?, 'new', ?,
          ?, ?, ?,
          ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?, ?,
          ?, ?, ?,
          ?, ?, ?,
          ?, ?,
          ?, ?
        )`
      )
      .run(
        primaryBranch.name,
        primaryBranch.city,
        primaryBranch.area,
        primaryBranch.address,
        cacNumber,
        primaryBranch.mapsUrl || "",
        halls.length,
        contactName,
        contactPhone,
        contactEmail,
        now,
        registeredBusinessName,
        businessPhone,
        businessEmail,
        ownerName,
        ownerPhone,
        ownerEmail,
        signatoryName,
        signatoryRole,
        signatoryPhone,
        signatoryEmail,
        bankName,
        accountNumber,
        accountName,
        ticketPrices,
        usualShowtimes,
        onlineSeatsAllocation,
        JSON.stringify(branches),
        JSON.stringify(halls),
        JSON.stringify(scanners),
        cacDoc.storedPath,
        cacDoc.originalName,
        agreementDoc.storedPath,
        agreementDoc.originalName
      ) as { lastInsertRowid?: number };

    const leadId = Number(result.lastInsertRowid ?? 0);

    const emailStatus = await sendPartnerOnboardingEmail(
      {
        leadId,
        registeredBusinessName,
        cacNumber,
        businessPhone,
        businessEmail,
        ownerName,
        ownerPhone,
        ownerEmail,
        contactName,
        contactPhone,
        contactEmail,
        signatoryName,
        signatoryRole,
        signatoryPhone,
        signatoryEmail,
        bankName,
        accountNumber,
        accountName,
        branches,
        halls,
        ticketPrices,
        usualShowtimes,
        onlineSeatsAllocation,
        scanners,
        cacCertificateName: cacDoc.originalName,
        signedAgreementName: agreementDoc.originalName,
      },
      { baseUrl: getRequestOrigin(req) }
    );

    return NextResponse.json({ ok: true, id: leadId, emailStatus }, { status: 201 });
  });
}
