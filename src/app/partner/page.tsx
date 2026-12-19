"use client";

import { useId, useRef, useState } from "react";
import Link from "next/link";
import type { PartnerBranch, PartnerHall, PartnerScanner } from "@/types";

const emptyBranch = (): PartnerBranch => ({
  name: "",
  city: "",
  area: "",
  address: "",
  mapsUrl: "",
});

const emptyHall = (branchName = ""): PartnerHall => ({
  branchName,
  name: "",
  totalSeats: 120,
  rows: "A-J",
  seatsPerRow: 12,
  vipRows: "I, J",
  aisles: "Center aisle",
});

const emptyScanner = (): PartnerScanner => ({
  name: "",
  email: "",
  phone: "",
});

export default function PartnerPage() {
  const formId = useId();
  const errorRef = useRef<HTMLParagraphElement>(null);

  const [registeredBusinessName, setRegisteredBusinessName] = useState("");
  const [cacNumber, setCacNumber] = useState("");
  const [businessPhone, setBusinessPhone] = useState("");
  const [businessEmail, setBusinessEmail] = useState("");

  const [ownerName, setOwnerName] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");

  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");

  const [signatoryName, setSignatoryName] = useState("");
  const [signatoryRole, setSignatoryRole] = useState("Managing Director");
  const [signatoryPhone, setSignatoryPhone] = useState("");
  const [signatoryEmail, setSignatoryEmail] = useState("");

  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountName, setAccountName] = useState("");

  const [branches, setBranches] = useState<PartnerBranch[]>([emptyBranch()]);
  const [halls, setHalls] = useState<PartnerHall[]>([emptyHall()]);
  const [scanners, setScanners] = useState<PartnerScanner[]>([emptyScanner()]);

  const [ticketPrices, setTicketPrices] = useState("");
  const [usualShowtimes, setUsualShowtimes] = useState("");
  const [onlineSeatsAllocation, setOnlineSeatsAllocation] = useState("");

  const [cacCertificate, setCacCertificate] = useState<File | null>(null);
  const [signedAgreement, setSignedAgreement] = useState<File | null>(null);

  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [doneId, setDoneId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function updateBranch(idx: number, patch: Partial<PartnerBranch>) {
    setBranches((prev) => prev.map((b, i) => (i === idx ? { ...b, ...patch } : b)));
  }

  function updateHall(idx: number, patch: Partial<PartnerHall>) {
    setHalls((prev) => prev.map((h, i) => (i === idx ? { ...h, ...patch } : h)));
  }

  function updateScanner(idx: number, patch: Partial<PartnerScanner>) {
    setScanners((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  }

  function copyOwnerToContact() {
    setContactName(ownerName);
    setContactPhone(ownerPhone);
    setContactEmail(ownerEmail);
  }

  function copyOwnerToSignatory() {
    setSignatoryName(ownerName);
    setSignatoryPhone(ownerPhone);
    setSignatoryEmail(ownerEmail);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!acceptedTerms) {
      setError("Please accept the Terms & Conditions to continue.");
      errorRef.current?.focus();
      return;
    }
    if (!cacCertificate) {
      setError("Please upload your CAC certificate (PDF or image).");
      errorRef.current?.focus();
      return;
    }
    if (!signedAgreement) {
      setError("Please upload the signed partnership agreement (PDF or image).");
      errorRef.current?.focus();
      return;
    }

    setLoading(true);
    setError("");
    try {
      const fd = new FormData();
      fd.set("registeredBusinessName", registeredBusinessName);
      fd.set("cacNumber", cacNumber);
      fd.set("businessPhone", businessPhone);
      fd.set("businessEmail", businessEmail);
      fd.set("ownerName", ownerName);
      fd.set("ownerPhone", ownerPhone);
      fd.set("ownerEmail", ownerEmail);
      fd.set("contactName", contactName);
      fd.set("contactPhone", contactPhone);
      fd.set("contactEmail", contactEmail);
      fd.set("signatoryName", signatoryName);
      fd.set("signatoryRole", signatoryRole);
      fd.set("signatoryPhone", signatoryPhone);
      fd.set("signatoryEmail", signatoryEmail);
      fd.set("bankName", bankName);
      fd.set("accountNumber", accountNumber);
      fd.set("accountName", accountName);
      fd.set("ticketPrices", ticketPrices);
      fd.set("usualShowtimes", usualShowtimes);
      fd.set("onlineSeatsAllocation", onlineSeatsAllocation);
      fd.set("branches", JSON.stringify(branches));
      fd.set(
        "halls",
        JSON.stringify(
          halls.map((h) => ({
            ...h,
            branchName: h.branchName || branches[0]?.name || "",
          }))
        )
      );
      fd.set("scanners", JSON.stringify(scanners));
      fd.set("cacCertificate", cacCertificate);
      fd.set("signedAgreement", signedAgreement);

      const res = await fetch("/api/partner", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not submit your application.");
      setDoneId(Number(data.id ?? 0));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit your application.");
      setTimeout(() => errorRef.current?.focus(), 0);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-4xl font-bold">Partner your cinema with SeatNaija</h1>
      <p className="mt-2 text-white/65">
        Only verified, existing physical cinemas in Nigeria can sell tickets on SeatNaija. Complete
        the onboarding checklist below — all details and documents are sent directly to our team for
        manual verification before activation.
      </p>

      {doneId !== null ? (
        <div className="glass-strong mt-8 rounded-3xl p-8 text-center" role="status" aria-live="polite">
          <h2 className="text-2xl font-bold text-gold">Partnership application received</h2>
          <p className="mt-2 text-white/75">
            Reference <span className="font-mono font-semibold text-white">#{doneId}</span>. Your
            business details, CAC certificate, hall layouts, bank details, scanning staff, and
            signed agreement have been sent to our verification team.
          </p>
          <p className="mt-3 text-sm text-white/60">
            Once we verify your documents and venue details, we will activate your cinema listing and
            portal access.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/portal/login" className="btn-primary">
              Go to Cinema Portal
            </Link>
            <Link href="/movies" className="btn-ghost">
              Browse movies
            </Link>
          </div>
        </div>
      ) : (
        <form
          onSubmit={submit}
          method="POST"
          encType="multipart/form-data"
          className="mt-8 space-y-6"
        >
          {/* 1. Registered Business & CAC */}
          <fieldset className="glass space-y-4 rounded-3xl p-6 sm:p-8">
            <legend className="px-2 text-xs font-semibold uppercase tracking-wider text-gold">
              1. Business &amp; CAC Registration
            </legend>
            <div>
              <label htmlFor={`${formId}-biz-name`} className="mb-1.5 block text-sm font-medium text-white/85">
                Registered business name <span className="text-gold">*</span>
              </label>
              <input
                id={`${formId}-biz-name`}
                name="registeredBusinessName"
                required
                autoComplete="organization"
                className="field"
                placeholder="e.g. Victoria Island Cinemas Ltd"
                value={registeredBusinessName}
                onChange={(e) => setRegisteredBusinessName(e.target.value)}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor={`${formId}-cac`} className="mb-1.5 block text-sm font-medium text-white/85">
                  CAC registration number <span className="text-gold">*</span>
                </label>
                <input
                  id={`${formId}-cac`}
                  name="cacNumber"
                  required
                  autoCorrect="off"
                  spellCheck={false}
                  className="field uppercase"
                  placeholder="e.g. RC-123456"
                  value={cacNumber}
                  onChange={(e) => setCacNumber(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor={`${formId}-cac-file`} className="mb-1.5 block text-sm font-medium text-white/85">
                  CAC certificate (PDF, JPG, PNG, WebP · max 10MB) <span className="text-gold">*</span>
                </label>
                <input
                  id={`${formId}-cac-file`}
                  name="cacCertificate"
                  type="file"
                  required
                  accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                  className="field file:mr-3 file:rounded-lg file:border-0 file:bg-gold/20 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-gold"
                  onChange={(e) => setCacCertificate(e.target.files?.[0] ?? null)}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor={`${formId}-biz-phone`} className="mb-1.5 block text-sm font-medium text-white/85">
                  Business phone number <span className="text-gold">*</span>
                </label>
                <input
                  id={`${formId}-biz-phone`}
                  name="businessPhone"
                  type="tel"
                  required
                  autoComplete="tel"
                  className="field"
                  placeholder="e.g. +234 800 000 0000"
                  value={businessPhone}
                  onChange={(e) => setBusinessPhone(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor={`${formId}-biz-email`} className="mb-1.5 block text-sm font-medium text-white/85">
                  Business email <span className="text-gold">*</span>
                </label>
                <input
                  id={`${formId}-biz-email`}
                  name="businessEmail"
                  type="email"
                  required
                  autoComplete="email"
                  autoCorrect="off"
                  autoCapitalize="none"
                  className="field"
                  placeholder="info@yourcinema.ng"
                  value={businessEmail}
                  onChange={(e) => setBusinessEmail(e.target.value)}
                />
              </div>
            </div>
          </fieldset>

          {/* 2. Cinema Branches */}
          <fieldset className="glass space-y-4 rounded-3xl p-6 sm:p-8">
            <legend className="px-2 text-xs font-semibold uppercase tracking-wider text-gold">
              2. Cinema Name &amp; Branch Addresses
            </legend>
            {branches.map((branch, idx) => (
              <div key={idx} className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-white">Branch {idx + 1}</p>
                  {branches.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setBranches((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-xs text-white/60 underline hover:text-white"
                    >
                      Remove branch
                    </button>
                  )}
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor={`${formId}-br-name-${idx}`} className="mb-1 block text-xs text-white/75">
                      Cinema / branch name <span className="text-gold">*</span>
                    </label>
                    <input
                      id={`${formId}-br-name-${idx}`}
                      required
                      className="field"
                      placeholder="e.g. Genesis Cinema Lekki"
                      value={branch.name}
                      onChange={(e) => updateBranch(idx, { name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label htmlFor={`${formId}-br-city-${idx}`} className="mb-1 block text-xs text-white/75">
                      City <span className="text-gold">*</span>
                    </label>
                    <input
                      id={`${formId}-br-city-${idx}`}
                      required
                      className="field"
                      placeholder="e.g. Lagos"
                      value={branch.city}
                      onChange={(e) => updateBranch(idx, { city: e.target.value })}
                    />
                  </div>
                  <div>
                    <label htmlFor={`${formId}-br-area-${idx}`} className="mb-1 block text-xs text-white/75">
                      Area <span className="text-gold">*</span>
                    </label>
                    <input
                      id={`${formId}-br-area-${idx}`}
                      required
                      className="field"
                      placeholder="e.g. Lekki Phase 1"
                      value={branch.area}
                      onChange={(e) => updateBranch(idx, { area: e.target.value })}
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor={`${formId}-br-addr-${idx}`} className="mb-1 block text-xs text-white/75">
                    Full physical address <span className="text-gold">*</span>
                  </label>
                  <textarea
                    id={`${formId}-br-addr-${idx}`}
                    required
                    rows={2}
                    autoComplete="street-address"
                    className="field"
                    placeholder="Street number, mall/plaza, landmarks"
                    value={branch.address}
                    onChange={(e) => updateBranch(idx, { address: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor={`${formId}-br-map-${idx}`} className="mb-1 block text-xs text-white/75">
                    Google Maps link or website (optional)
                  </label>
                  <input
                    id={`${formId}-br-map-${idx}`}
                    type="url"
                    className="field"
                    placeholder="https://maps.google.com/..."
                    value={branch.mapsUrl ?? ""}
                    onChange={(e) => updateBranch(idx, { mapsUrl: e.target.value })}
                  />
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setBranches((prev) => [...prev, emptyBranch()])}
              className="btn-ghost text-sm"
            >
              + Add another branch
            </button>
          </fieldset>

          {/* 3. Owner, Main Contact & Signatory */}
          <fieldset className="glass space-y-5 rounded-3xl p-6 sm:p-8">
            <legend className="px-2 text-xs font-semibold uppercase tracking-wider text-gold">
              3. Owner, Main Contact &amp; Agreement Signatory
            </legend>

            <div className="space-y-3">
              <p className="text-sm font-semibold text-white">Owner or Director</p>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor={`${formId}-own-name`} className="mb-1 block text-xs text-white/75">
                    Full name <span className="text-gold">*</span>
                  </label>
                  <input
                    id={`${formId}-own-name`}
                    name="ownerName"
                    required
                    autoComplete="name"
                    className="field"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor={`${formId}-own-phone`} className="mb-1 block text-xs text-white/75">
                    Phone <span className="text-gold">*</span>
                  </label>
                  <input
                    id={`${formId}-own-phone`}
                    name="ownerPhone"
                    type="tel"
                    required
                    className="field"
                    value={ownerPhone}
                    onChange={(e) => setOwnerPhone(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor={`${formId}-own-email`} className="mb-1 block text-xs text-white/75">
                    Email <span className="text-gold">*</span>
                  </label>
                  <input
                    id={`${formId}-own-email`}
                    name="ownerEmail"
                    type="email"
                    required
                    className="field"
                    value={ownerEmail}
                    onChange={(e) => setOwnerEmail(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3 border-t border-white/10 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-white">Main Contact Person</p>
                <button
                  type="button"
                  onClick={copyOwnerToContact}
                  className="text-xs text-gold underline hover:text-gold/80"
                >
                  Same as owner/director
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor={`${formId}-cnt-name`} className="mb-1 block text-xs text-white/75">
                    Full name <span className="text-gold">*</span>
                  </label>
                  <input
                    id={`${formId}-cnt-name`}
                    name="contactName"
                    required
                    className="field"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor={`${formId}-cnt-phone`} className="mb-1 block text-xs text-white/75">
                    Phone <span className="text-gold">*</span>
                  </label>
                  <input
                    id={`${formId}-cnt-phone`}
                    name="contactPhone"
                    type="tel"
                    required
                    className="field"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor={`${formId}-cnt-email`} className="mb-1 block text-xs text-white/75">
                    Email <span className="text-gold">*</span>
                  </label>
                  <input
                    id={`${formId}-cnt-email`}
                    name="contactEmail"
                    type="email"
                    required
                    className="field"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3 border-t border-white/10 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-white">Person Who Can Sign the Agreement</p>
                <button
                  type="button"
                  onClick={copyOwnerToSignatory}
                  className="text-xs text-gold underline hover:text-gold/80"
                >
                  Same as owner/director
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor={`${formId}-sig-name`} className="mb-1 block text-xs text-white/75">
                    Full name <span className="text-gold">*</span>
                  </label>
                  <input
                    id={`${formId}-sig-name`}
                    name="signatoryName"
                    required
                    className="field"
                    value={signatoryName}
                    onChange={(e) => setSignatoryName(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor={`${formId}-sig-role`} className="mb-1 block text-xs text-white/75">
                    Role / Title <span className="text-gold">*</span>
                  </label>
                  <input
                    id={`${formId}-sig-role`}
                    name="signatoryRole"
                    required
                    className="field"
                    placeholder="e.g. Managing Director"
                    value={signatoryRole}
                    onChange={(e) => setSignatoryRole(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor={`${formId}-sig-phone`} className="mb-1 block text-xs text-white/75">
                    Phone <span className="text-gold">*</span>
                  </label>
                  <input
                    id={`${formId}-sig-phone`}
                    name="signatoryPhone"
                    type="tel"
                    required
                    className="field"
                    value={signatoryPhone}
                    onChange={(e) => setSignatoryPhone(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor={`${formId}-sig-email`} className="mb-1 block text-xs text-white/75">
                    Email <span className="text-gold">*</span>
                  </label>
                  <input
                    id={`${formId}-sig-email`}
                    name="signatoryEmail"
                    type="email"
                    required
                    className="field"
                    value={signatoryEmail}
                    onChange={(e) => setSignatoryEmail(e.target.value)}
                  />
                </div>
              </div>
            </div>
          </fieldset>

          {/* 4. Business Bank Account */}
          <fieldset className="glass space-y-4 rounded-3xl p-6 sm:p-8">
            <legend className="px-2 text-xs font-semibold uppercase tracking-wider text-gold">
              4. Business Bank Account (Payouts)
            </legend>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor={`${formId}-bank-name`} className="mb-1.5 block text-sm font-medium text-white/85">
                  Bank name <span className="text-gold">*</span>
                </label>
                <input
                  id={`${formId}-bank-name`}
                  name="bankName"
                  required
                  className="field"
                  placeholder="e.g. GTBank / Zenith Bank"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor={`${formId}-acct-num`} className="mb-1.5 block text-sm font-medium text-white/85">
                  Account number (10 digits) <span className="text-gold">*</span>
                </label>
                <input
                  id={`${formId}-acct-num`}
                  name="accountNumber"
                  type="text"
                  inputMode="numeric"
                  pattern="\d{10}"
                  maxLength={10}
                  required
                  className="field font-mono"
                  placeholder="0123456789"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, "").slice(0, 10))}
                />
              </div>
              <div>
                <label htmlFor={`${formId}-acct-name`} className="mb-1.5 block text-sm font-medium text-white/85">
                  Account name (business) <span className="text-gold">*</span>
                </label>
                <input
                  id={`${formId}-acct-name`}
                  name="accountName"
                  required
                  className="field"
                  placeholder="Registered business account name"
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                />
              </div>
            </div>
          </fieldset>

          {/* 5. Halls & Seat Layout */}
          <fieldset className="glass space-y-4 rounded-3xl p-6 sm:p-8">
            <legend className="px-2 text-xs font-semibold uppercase tracking-wider text-gold">
              5. Halls &amp; Seat Layout
            </legend>
            {halls.map((hall, idx) => (
              <div key={idx} className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-white">Hall {idx + 1}</p>
                  {halls.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setHalls((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-xs text-white/60 underline hover:text-white"
                    >
                      Remove hall
                    </button>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor={`${formId}-h-br-${idx}`} className="mb-1 block text-xs text-white/75">
                      Branch
                    </label>
                    <select
                      id={`${formId}-h-br-${idx}`}
                      className="field"
                      value={hall.branchName || branches[0]?.name || ""}
                      onChange={(e) => updateHall(idx, { branchName: e.target.value })}
                    >
                      {branches.map((b, bIdx) => (
                        <option key={bIdx} value={b.name || `Branch ${bIdx + 1}`} className="bg-ink text-white">
                          {b.name || `Branch ${bIdx + 1}`}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor={`${formId}-h-name-${idx}`} className="mb-1 block text-xs text-white/75">
                      Hall name <span className="text-gold">*</span>
                    </label>
                    <input
                      id={`${formId}-h-name-${idx}`}
                      required
                      className="field"
                      placeholder="e.g. Hall 1 / IMAX"
                      value={hall.name}
                      onChange={(e) => updateHall(idx, { name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label htmlFor={`${formId}-h-total-${idx}`} className="mb-1 block text-xs text-white/75">
                      Total seats <span className="text-gold">*</span>
                    </label>
                    <input
                      id={`${formId}-h-total-${idx}`}
                      type="number"
                      min={1}
                      max={1000}
                      required
                      className="field"
                      value={hall.totalSeats}
                      onChange={(e) => updateHall(idx, { totalSeats: Number(e.target.value) })}
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-4">
                  <div>
                    <label htmlFor={`${formId}-h-rows-${idx}`} className="mb-1 block text-xs text-white/75">
                      Rows <span className="text-gold">*</span>
                    </label>
                    <input
                      id={`${formId}-h-rows-${idx}`}
                      required
                      className="field"
                      placeholder="e.g. A-J"
                      value={hall.rows}
                      onChange={(e) => updateHall(idx, { rows: e.target.value })}
                    />
                  </div>
                  <div>
                    <label htmlFor={`${formId}-h-spr-${idx}`} className="mb-1 block text-xs text-white/75">
                      Seats per row <span className="text-gold">*</span>
                    </label>
                    <input
                      id={`${formId}-h-spr-${idx}`}
                      type="number"
                      min={1}
                      max={100}
                      required
                      className="field"
                      value={hall.seatsPerRow}
                      onChange={(e) => updateHall(idx, { seatsPerRow: Number(e.target.value) })}
                    />
                  </div>
                  <div>
                    <label htmlFor={`${formId}-h-vip-${idx}`} className="mb-1 block text-xs text-white/75">
                      VIP rows
                    </label>
                    <input
                      id={`${formId}-h-vip-${idx}`}
                      className="field"
                      placeholder="e.g. I, J or None"
                      value={hall.vipRows}
                      onChange={(e) => updateHall(idx, { vipRows: e.target.value })}
                    />
                  </div>
                  <div>
                    <label htmlFor={`${formId}-h-aisles-${idx}`} className="mb-1 block text-xs text-white/75">
                      Aisles
                    </label>
                    <input
                      id={`${formId}-h-aisles-${idx}`}
                      className="field"
                      placeholder="e.g. After seat 6"
                      value={hall.aisles}
                      onChange={(e) => updateHall(idx, { aisles: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setHalls((prev) => [...prev, emptyHall(branches[0]?.name || "")])}
              className="btn-ghost text-sm"
            >
              + Add another hall
            </button>
          </fieldset>

          {/* 6. Pricing, Showtimes & Online Seats */}
          <fieldset className="glass space-y-4 rounded-3xl p-6 sm:p-8">
            <legend className="px-2 text-xs font-semibold uppercase tracking-wider text-gold">
              6. Ticket Prices, Showtimes &amp; Online Seat Allocation
            </legend>
            <div>
              <label htmlFor={`${formId}-prices`} className="mb-1.5 block text-sm font-medium text-white/85">
                Ticket prices <span className="text-gold">*</span>
              </label>
              <textarea
                id={`${formId}-prices`}
                name="ticketPrices"
                required
                rows={2}
                className="field"
                placeholder="e.g. Standard ₦4,000, VIP ₦6,500, 3D ₦5,000, Weekend +₦500"
                value={ticketPrices}
                onChange={(e) => setTicketPrices(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor={`${formId}-showtimes`} className="mb-1.5 block text-sm font-medium text-white/85">
                Usual showtimes <span className="text-gold">*</span>
              </label>
              <textarea
                id={`${formId}-showtimes`}
                name="usualShowtimes"
                required
                rows={2}
                className="field"
                placeholder="e.g. Mon-Sun: 12:00 PM, 2:30 PM, 5:15 PM, 8:00 PM"
                value={usualShowtimes}
                onChange={(e) => setUsualShowtimes(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor={`${formId}-online-seats`} className="mb-1.5 block text-sm font-medium text-white/85">
                How many seats will you sell online? <span className="text-gold">*</span>
              </label>
              <input
                id={`${formId}-online-seats`}
                name="onlineSeatsAllocation"
                required
                className="field"
                placeholder="e.g. All seats (100%) or 80 seats per show"
                value={onlineSeatsAllocation}
                onChange={(e) => setOnlineSeatsAllocation(e.target.value)}
              />
            </div>
          </fieldset>

          {/* 7. Door Scanning Staff */}
          <fieldset className="glass space-y-4 rounded-3xl p-6 sm:p-8">
            <legend className="px-2 text-xs font-semibold uppercase tracking-wider text-gold">
              7. Staff Member(s) for QR Ticket Scanning (at least 1)
            </legend>
            {scanners.map((scanner, idx) => (
              <div key={idx} className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-white">Scanner Staff {idx + 1}</p>
                  {scanners.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setScanners((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-xs text-white/60 underline hover:text-white"
                    >
                      Remove staff
                    </button>
                  )}
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor={`${formId}-sc-name-${idx}`} className="mb-1 block text-xs text-white/75">
                      Full name <span className="text-gold">*</span>
                    </label>
                    <input
                      id={`${formId}-sc-name-${idx}`}
                      required
                      className="field"
                      value={scanner.name}
                      onChange={(e) => updateScanner(idx, { name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label htmlFor={`${formId}-sc-email-${idx}`} className="mb-1 block text-xs text-white/75">
                      Email <span className="text-gold">*</span>
                    </label>
                    <input
                      id={`${formId}-sc-email-${idx}`}
                      type="email"
                      required
                      className="field"
                      value={scanner.email}
                      onChange={(e) => updateScanner(idx, { email: e.target.value })}
                    />
                  </div>
                  <div>
                    <label htmlFor={`${formId}-sc-phone-${idx}`} className="mb-1 block text-xs text-white/75">
                      Phone <span className="text-gold">*</span>
                    </label>
                    <input
                      id={`${formId}-sc-phone-${idx}`}
                      type="tel"
                      required
                      className="field"
                      value={scanner.phone}
                      onChange={(e) => updateScanner(idx, { phone: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setScanners((prev) => [...prev, emptyScanner()])}
              className="btn-ghost text-sm"
            >
              + Add another scanning staff
            </button>
          </fieldset>

          {/* 8. Signed Agreement & Submit */}
          <fieldset className="glass space-y-4 rounded-3xl p-6 sm:p-8">
            <legend className="px-2 text-xs font-semibold uppercase tracking-wider text-gold">
              8. Signed Agreement &amp; Submission
            </legend>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold/30 bg-gold/10 p-3.5 text-xs">
              <p className="text-white/85">
                Need the agreement form? Open our printable agreement, sign it, and upload it below.
              </p>
              <Link
                href="/partner/agreement"
                target="_blank"
                rel="noreferrer"
                className="rounded-lg bg-gold px-3 py-1.5 font-semibold text-ink hover:bg-gold/90"
              >
                Download / Print Agreement
              </Link>
            </div>
            <div>
              <label htmlFor={`${formId}-agreement-file`} className="mb-1.5 block text-sm font-medium text-white/85">
                Signed partnership agreement (PDF, JPG, PNG, WebP · max 10MB) <span className="text-gold">*</span>
              </label>
              <input
                id={`${formId}-agreement-file`}
                name="signedAgreement"
                type="file"
                required
                accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                className="field file:mr-3 file:rounded-lg file:border-0 file:bg-gold/20 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-gold"
                onChange={(e) => setSignedAgreement(e.target.files?.[0] ?? null)}
              />
            </div>

            <div className="rounded-xl border border-white/10 bg-white/5 p-3.5 text-xs text-white/75">
              <p className="font-semibold text-white">Partner Plan: ₦25,000 / month</p>
              <p className="mt-1 text-white/60">
                Verified cinemas pay ₦25,000/month and receive full access to online seat maps, door
                QR scanning, and standing table box-office sales. SeatNaija adds ₦1,000 per online
                ticket.
              </p>
            </div>

            <div className="flex items-start gap-2.5 text-xs text-white/75">
              <input
                id={`${formId}-terms`}
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-white/20 bg-white/10 accent-gold"
              />
              <label htmlFor={`${formId}-terms`} className="cursor-pointer">
                I confirm all details and documents provided are accurate for a real, existing
                cinema and agree to the{" "}
                <Link href="/terms" className="text-gold underline hover:text-gold/80">
                  Terms &amp; Conditions
                </Link>{" "}
                (including the ₦25,000/month subscription).
              </label>
            </div>

            {error && (
              <p
                ref={errorRef}
                tabIndex={-1}
                role="alert"
                className="rounded-xl border border-gold/40 bg-gold/10 p-3 text-sm text-gold"
              >
                {error}
              </p>
            )}

            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? "Submitting verification package..." : "Submit for verification"}
            </button>
          </fieldset>
        </form>
      )}
    </div>
  );
}
