"use client";

import { useCallback, useEffect, useState } from "react";
import { portalFetch } from "@/lib/portalClient";
import { formatNaira } from "@/utils/formatNaira";
import { MIN_MONTHLY_SUBSCRIPTION } from "@/lib/pricing";

type CinemaItem = {
  id: string;
  name: string;
  city: string;
  area: string;
  address: string;
  basePrice: number;
  amenities: string[];
  hallsCount?: number;
  active: boolean;
  verified?: boolean;
  cacNumber?: string;
  mapsUrl?: string;
  paystackSubaccount?: string;
  bankName?: string;
  bankCode?: string;
  accountNumberMasked?: string;
  accountName?: string;
};

type BankItem = { name: string; code: string };

type PromoItem = {
  code: string;
  description: string;
  discountType: string;
  discountValue: number;
  active: boolean;
  usesCount: number;
};

type StaffItem = {
  id: number;
  email: string;
  name: string;
  role: string;
  cinemaId: string | null;
  isOwner?: boolean;
};

import type { PartnerBranch, PartnerHall, PartnerScanner } from "@/types";

type LeadItem = {
  id: number;
  cinema: string;
  city: string;
  area?: string;
  address?: string;
  cac_number?: string;
  maps_url?: string;
  halls_count?: number;
  name: string;
  phone: string;
  email: string;
  status: string;
  created_at?: number;
  registered_business_name?: string;
  business_phone?: string;
  business_email?: string;
  owner_name?: string;
  owner_phone?: string;
  owner_email?: string;
  signatory_name?: string;
  signatory_role?: string;
  signatory_phone?: string;
  signatory_email?: string;
  bank_name?: string;
  account_number?: string;
  account_name?: string;
  ticket_prices?: string;
  usual_showtimes?: string;
  online_seats_allocation?: string;
  branches?: PartnerBranch[];
  halls?: PartnerHall[];
  scanners?: PartnerScanner[];
  has_cac_certificate?: boolean;
  cac_certificate_name?: string;
  has_signed_agreement?: boolean;
  signed_agreement_name?: string;
};

export default function PortalManagePage() {
  const [role, setRole] = useState<"admin" | "cinema">("cinema");
  const [isOwner, setIsOwner] = useState(false);
  const [cinemas, setCinemas] = useState<CinemaItem[]>([]);
  const [cinemaId, setCinemaId] = useState("");
  const [subaccount, setSubaccount] = useState("");
  const [banks, setBanks] = useState<BankItem[]>([]);
  const [bankCode, setBankCode] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [connectingBank, setConnectingBank] = useState(false);
  const [showManualSub, setShowManualSub] = useState(false);
  const [promos, setPromos] = useState<PromoItem[]>([]);
  const [staffUsers, setStaffUsers] = useState<StaffItem[]>([]);
  const [leads, setLeads] = useState<LeadItem[]>([]);
  const [paymentMode, setPaymentMode] = useState<"paystack" | "demo">("demo");
  const [onboardResult, setOnboardResult] = useState<{
    leadId: number;
    cinemas: { id: string; name: string; city: string }[];
    accounts: { email: string; name: string; role: string; inviteToken?: string }[];
  } | null>(null);
  const [approvingId, setApprovingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  // Edit current cinema form (cinema owner or admin)
  const [myCinema, setMyCinema] = useState({
    name: "",
    city: "",
    area: "",
    address: "",
    basePrice: "4000",
    hallsCount: "3",
    cacNumber: "",
    mapsUrl: "",
    amenities: "",
  });

  // Add new cinema form (platform admin)
  const [cForm, setCForm] = useState({
    name: "",
    city: "",
    area: "",
    address: "",
    basePrice: "4000",
    hallsCount: "3",
    cacNumber: "",
    mapsUrl: "",
    amenities: "AC, Recliner, Popcorn Bar",
    paystackSubaccount: "",
  });

  // Add staff form (platform admin or cinema owner)
  const [sForm, setSForm] = useState({
    name: "",
    email: "",
    role: "cinema",
    cinemaId: "",
    password: "",
  });

  const load = useCallback(async (cid?: string) => {
    try {
      const qs = cid ? `?cinema=${encodeURIComponent(cid)}` : "";
      const res = await portalFetch(`/api/portal/overview${qs}`);
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "Could not load settings.");
      setRole(d.role);
      setIsOwner(Boolean(d.isOwner));
      const cList = (d.cinemas ?? []) as CinemaItem[];
      setCinemas(cList);
      const activeId = d.cinema?.id ?? cList[0]?.id ?? "";
      setCinemaId(activeId);
      const activeCinema = cList.find((c) => c.id === activeId);
      setSubaccount(activeCinema?.paystackSubaccount ?? "");
      if (activeCinema) {
        setMyCinema({
          name: activeCinema.name,
          city: activeCinema.city,
          area: activeCinema.area,
          address: activeCinema.address,
          basePrice: String(activeCinema.basePrice),
          hallsCount: String(activeCinema.hallsCount ?? 3),
          cacNumber: activeCinema.cacNumber ?? "",
          mapsUrl: activeCinema.mapsUrl ?? "",
          amenities: activeCinema.amenities.join(", "),
        });
      }
      setPromos(d.promos ?? []);
      setStaffUsers(d.staffUsers ?? []);
      setLeads(d.leads ?? []);
      setSForm((cur) => ({ ...cur, cinemaId: cur.cinemaId || activeId }));
    } catch (e) {
      if (e instanceof Error && e.message !== "unauthorized") setErr(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void load();
      void portalFetch("/api/portal/banks")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.banks) setBanks(d.banks);
        })
        .catch(() => {});
      void fetch("/api/payments/config")
        .then((r) => (r.ok ? r.json() : null))
        .then((c) => {
          if (c?.mode === "paystack" || c?.mode === "demo") setPaymentMode(c.mode);
        })
        .catch(() => {});
    }, 0);
    return () => clearTimeout(t);
  }, [load]);

  async function connectBankAccount(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setMsg("");
    setConnectingBank(true);
    try {
      const selectedBank = banks.find((b) => b.code === bankCode);
      const res = await portalFetch("/api/portal/payout-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cinemaId,
          bankCode,
          bankName: selectedBank?.name ?? bankCode,
          accountNumber,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "Could not connect bank account.");
      setMsg(
        `Bank account connected (${d.bankName} ${d.accountNumberMasked} · ${d.accountName}). Split code: ${d.subaccountCode}`
      );
      setAccountNumber("");
      await load(cinemaId);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Could not connect bank account.");
    } finally {
      setConnectingBank(false);
    }
  }

  async function savePayout(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setMsg("");
    const res = await portalFetch("/api/portal/cinemas", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cinemaId, paystackSubaccount: subaccount }),
    });
    const d = await res.json();
    if (!res.ok) {
      setErr(d.error ?? "Could not save payout subaccount.");
      return;
    }
    setMsg("Cinema Paystack subaccount updated.");
    await load(cinemaId);
  }

  async function saveMyCinema(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setMsg("");
    const res = await portalFetch("/api/portal/cinemas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: cinemaId,
        ...myCinema,
        basePrice: Number(myCinema.basePrice),
        hallsCount: Number(myCinema.hallsCount),
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setErr(d.error ?? "Could not update cinema details.");
      return;
    }
    setMsg("Cinema details updated.");
    await load(cinemaId);
  }

  async function toggleVerifyCinema(c: CinemaItem) {
    setErr("");
    setMsg("");
    const next = !(c.verified && c.active);
    const res = await portalFetch("/api/portal/cinemas", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cinemaId: c.id, verified: next }),
    });
    const d = await res.json();
    if (!res.ok) {
      setErr(d.error ?? "Could not update cinema verification.");
      return;
    }
    setMsg(`${c.name} is now ${next ? "Verified & Live" : "Paused / Unverified"}.`);
    await load(cinemaId);
  }

  async function paySubscription() {
    setErr("");
    setMsg("");
    const res = await portalFetch("/api/portal/subscription", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const d = await res.json();
    if (!res.ok) {
      setErr(d.error ?? "Could not start subscription payment.");
      return;
    }
    if (d.mode === "paystack" && d.authorizationUrl) {
      window.location.href = d.authorizationUrl;
      return;
    }
    setMsg(`Monthly subscription active (Demo ref: ${d.reference}).`);
  }

  async function createCinema(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setMsg("");
    const res = await portalFetch("/api/portal/cinemas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...cForm,
        basePrice: Number(cForm.basePrice),
        hallsCount: Number(cForm.hallsCount),
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setErr(d.error ?? "Could not save cinema.");
      return;
    }
    setMsg(`Cinema "${d.cinema.name}" saved.`);
    setCForm({
      name: "",
      city: "",
      area: "",
      address: "",
      basePrice: "4000",
      hallsCount: "3",
      cacNumber: "",
      mapsUrl: "",
      amenities: "AC, Recliner, Popcorn Bar",
      paystackSubaccount: "",
    });
    await load(cinemaId);
  }

  async function togglePromo(p: PromoItem) {
    setErr("");
    const res = await portalFetch("/api/portal/promos", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: p.code, active: !p.active }),
    });
    if (res.ok) await load(cinemaId);
  }

  async function createStaff(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setMsg("");
    const res = await portalFetch("/api/portal/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...sForm,
        cinemaId: role === "admin" ? sForm.cinemaId : cinemaId,
        role: role === "admin" ? sForm.role : "cinema",
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setErr(d.error ?? "Could not create staff user.");
      return;
    }
    setMsg(`Staff account created for ${sForm.email}.`);
    setSForm({ name: "", email: "", role: "cinema", cinemaId, password: "" });
    await load(cinemaId);
  }

  async function removeStaff(id: number) {
    setErr("");
    const res = await portalFetch("/api/portal/staff", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    const d = await res.json();
    if (!res.ok) {
      setErr(d.error ?? "Could not remove staff user.");
      return;
    }
    await load(cinemaId);
  }

  async function updateLead(id: number, status: string) {
    const res = await portalFetch(`/api/portal/leads/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) await load(cinemaId);
  }

  async function approveLead(id: number) {
    setErr("");
    setMsg("");
    setApprovingId(id);
    try {
      const res = await portalFetch(`/api/portal/leads/${id}/approve`, {
        method: "POST",
      });
      const d = await res.json();
      if (!res.ok) {
        setErr(d.error ?? "Could not approve and onboard application.");
        return;
      }
      setOnboardResult({
        leadId: id,
        cinemas: d.cinemas ?? [],
        accounts: d.accounts ?? [],
      });
      if (d.emailStatus && d.emailStatus.cinemaSent === false) {
        setErr(
          `Application #${id} was approved and onboarded, but the email to the cinema could not be sent: ${
            d.emailStatus.cinemaError || "check RESEND_API_KEY and EMAIL_FROM"
          }`
        );
      } else {
        setMsg(`Application #${id} approved, onboarded, and confirmation email sent.`);
      }
      await load(cinemaId);
    } finally {
      setApprovingId(null);
    }
  }

  const canManageOwnCinema = role === "admin" || isOwner;
  const activeCinemaObj = cinemas.find((c) => c.id === cinemaId);

  if (loading) return <p className="text-white/60">Loading settings...</p>;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Settings &amp; Billing</h1>
          <p className="text-sm text-white/60">
            Manage your cinema details, monthly subscription, Paystack payout split, and staff logins.
          </p>
        </div>
        {cinemas.length > 1 && (
          <select
            className="field w-auto"
            value={cinemaId}
            onChange={(e) => void load(e.target.value)}
          >
            {cinemas.map((c) => (
              <option key={c.id} value={c.id} className="bg-ink text-white">
                {c.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {err && <p className="rounded-xl border border-gold/40 bg-gold/10 p-3 text-sm text-gold">{err}</p>}
      {msg && (
        <p className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-3 text-sm text-emerald-300">
          {msg}
        </p>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <div className="glass rounded-3xl p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold">Monthly Cinema Subscription</h2>
            {activeCinemaObj && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  activeCinemaObj.verified && activeCinemaObj.active
                    ? "bg-emerald-400/15 text-emerald-300"
                    : "bg-gold/15 text-gold"
                }`}
              >
                {activeCinemaObj.verified && activeCinemaObj.active ? "Verified & Live" : "Pending verification"}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-white/65">
            Required for verified cinemas to sell online tickets, scan QR passes, and use the standing table.
          </p>
          <p className="font-display mt-4 text-3xl font-bold text-gold">
            {formatNaira(MIN_MONTHLY_SUBSCRIPTION)} <span className="text-sm font-normal text-white/55">/ month</span>
          </p>
          <button type="button" onClick={paySubscription} className="btn-primary mt-5">
            Pay monthly subscription
          </button>
        </div>

        <div className="glass rounded-3xl p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold">Automatic Bank Payout Split</h2>
            {activeCinemaObj?.paystackSubaccount && (
              <span className="rounded-full bg-emerald-400/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                Split active
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-white/65">
            Connect the cinema&apos;s Nigerian bank account. Whenever a guest pays online, Paystack
            automatically sends the cinema&apos;s ticket share to this bank account and SeatNaija
            keeps the ₦1,000/ticket fee.
          </p>

          {activeCinemaObj?.paystackSubaccount && (
            <div className="mt-3 rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-3 text-xs">
              <p className="font-semibold text-emerald-300">
                {activeCinemaObj.bankName
                  ? `${activeCinemaObj.bankName} · ${activeCinemaObj.accountNumberMasked}`
                  : "Paystack Split Connected"}
              </p>
              {activeCinemaObj.accountName && (
                <p className="text-white/80">{activeCinemaObj.accountName}</p>
              )}
              <p className="mt-0.5 text-white/55">
                Subaccount: <code>{activeCinemaObj.paystackSubaccount}</code>
              </p>
            </div>
          )}

          <form onSubmit={connectBankAccount} className="mt-4 space-y-2.5">
            <select
              required
              className="field"
              value={bankCode}
              onChange={(e) => setBankCode(e.target.value)}
            >
              <option value="" className="bg-ink text-white">
                Select Nigerian bank...
              </option>
              {banks.map((b) => (
                <option key={b.code} value={b.code} className="bg-ink text-white">
                  {b.name}
                </option>
              ))}
            </select>
            <input
              required
              maxLength={10}
              className="field"
              placeholder="10-digit bank account number"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ""))}
            />
            <button type="submit" disabled={connectingBank} className="btn-primary w-full">
              {connectingBank
                ? "Verifying bank & creating split..."
                : activeCinemaObj?.paystackSubaccount
                ? "Update bank account"
                : "Connect bank account"}
            </button>
          </form>

          <button
            type="button"
            onClick={() => setShowManualSub((v) => !v)}
            className="mt-3 text-xs text-white/50 underline hover:text-white/80"
          >
            {showManualSub ? "Hide manual subaccount option" : "Or enter existing ACCT_ code manually"}
          </button>

          {showManualSub && (
            <form onSubmit={savePayout} className="mt-3 flex gap-2">
              <input
                className="field flex-1"
                placeholder="ACCT_xxxxxxxxxxxx"
                value={subaccount}
                onChange={(e) => setSubaccount(e.target.value)}
              />
              <button type="submit" className="btn-ghost shrink-0">
                Save
              </button>
            </form>
          )}
        </div>
      </div>

      {canManageOwnCinema && (
        <form onSubmit={saveMyCinema} className="glass space-y-4 rounded-3xl p-6">
          <h2 className="font-display text-xl font-bold">Cinema Details &amp; Verification Info</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              required
              className="field"
              placeholder="Cinema name"
              value={myCinema.name}
              onChange={(e) => setMyCinema({ ...myCinema, name: e.target.value })}
            />
            <input
              required
              className="field"
              placeholder="City"
              value={myCinema.city}
              onChange={(e) => setMyCinema({ ...myCinema, city: e.target.value })}
            />
            <input
              required
              className="field"
              placeholder="Area"
              value={myCinema.area}
              onChange={(e) => setMyCinema({ ...myCinema, area: e.target.value })}
            />
            <input
              required
              className="field"
              placeholder="Physical street address"
              value={myCinema.address}
              onChange={(e) => setMyCinema({ ...myCinema, address: e.target.value })}
            />
            <input
              className="field uppercase"
              placeholder="CAC / RC Number"
              value={myCinema.cacNumber}
              onChange={(e) => setMyCinema({ ...myCinema, cacNumber: e.target.value })}
            />
            <input
              type="url"
              className="field"
              placeholder="Google Maps link or website"
              value={myCinema.mapsUrl}
              onChange={(e) => setMyCinema({ ...myCinema, mapsUrl: e.target.value })}
            />
            <input
              required
              type="number"
              min={500}
              max={100000}
              className="field"
              placeholder="Default ticket price (₦)"
              value={myCinema.basePrice}
              onChange={(e) => setMyCinema({ ...myCinema, basePrice: e.target.value })}
            />
            <input
              required
              type="number"
              min={1}
              max={30}
              className="field"
              placeholder="Screens / halls"
              value={myCinema.hallsCount}
              onChange={(e) => setMyCinema({ ...myCinema, hallsCount: e.target.value })}
            />
            <input
              className="field sm:col-span-2"
              placeholder="Amenities (comma-separated)"
              value={myCinema.amenities}
              onChange={(e) => setMyCinema({ ...myCinema, amenities: e.target.value })}
            />
          </div>
          <button type="submit" className="btn-primary">
            Update cinema details
          </button>
        </form>
      )}

      {canManageOwnCinema && (
        <div className="glass rounded-3xl p-6">
          <h2 className="font-display text-xl font-bold">
            {role === "admin" ? "All Staff Accounts" : "Your Cinema Staff Accounts"}
          </h2>
          <p className="mt-1 text-xs text-white/60">
            Create logins for door QR scanners and standing-table cashiers.
          </p>
          <form onSubmit={createStaff} className="mt-4 grid gap-2.5 sm:grid-cols-2">
            <input
              required
              className="field"
              placeholder="Staff name"
              value={sForm.name}
              onChange={(e) => setSForm({ ...sForm, name: e.target.value })}
            />
            <input
              required
              type="email"
              className="field"
              placeholder="Email"
              value={sForm.email}
              onChange={(e) => setSForm({ ...sForm, email: e.target.value })}
            />
            {role === "admin" && (
              <>
                <select
                  className="field"
                  value={sForm.role}
                  onChange={(e) => setSForm({ ...sForm, role: e.target.value })}
                >
                  <option value="cinema" className="bg-ink text-white">Cinema staff</option>
                  <option value="admin" className="bg-ink text-white">Platform admin</option>
                </select>
                <select
                  className="field"
                  value={sForm.cinemaId}
                  onChange={(e) => setSForm({ ...sForm, cinemaId: e.target.value })}
                >
                  {cinemas.map((c) => (
                    <option key={c.id} value={c.id} className="bg-ink text-white">
                      {c.name}
                    </option>
                  ))}
                </select>
              </>
            )}
            <input
              required
              type="password"
              minLength={8}
              className="field sm:col-span-2"
              placeholder="Password (min 8 chars)"
              value={sForm.password}
              onChange={(e) => setSForm({ ...sForm, password: e.target.value })}
            />
            <button type="submit" className="btn-primary sm:col-span-2">
              Create staff login
            </button>
          </form>
          <div className="mt-4 space-y-2">
            {staffUsers.map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs"
              >
                <span>
                  <strong>{u.name}</strong> ({u.isOwner ? "cinema admin" : u.role}) · {u.email}
                </span>
                {!u.isOwner && (
                  <button
                    type="button"
                    onClick={() => void removeStaff(u.id)}
                    className="text-gold hover:underline"
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {role === "admin" && (
        <>
          <div className="glass rounded-3xl p-6">
            <h2 className="font-display text-xl font-bold">Cinema Verification &amp; Live Status</h2>
            <div className="mt-4 space-y-2.5">
              {cinemas.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 p-3 text-sm"
                >
                  <div>
                    <p className="font-bold">
                      {c.name} · <span className="text-white/60">{c.area}, {c.city}</span>
                    </p>
                    <p className="text-xs text-white/60">
                      {c.address} {c.cacNumber ? `· CAC: ${c.cacNumber}` : ""}
                    </p>
                    {c.mapsUrl && (
                      <a
                        href={c.mapsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-gold underline"
                      >
                        Verify venue link
                      </a>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void toggleVerifyCinema(c)}
                    className={`btn-sm ${c.verified && c.active ? "btn-ghost" : "btn-primary"}`}
                  >
                    {c.verified && c.active ? "Pause cinema" : "Verify & Go Live"}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <form onSubmit={createCinema} className="glass space-y-4 rounded-3xl p-6">
            <h2 className="font-display text-xl font-bold">Add verified cinema</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                required
                className="field"
                placeholder="Cinema name"
                value={cForm.name}
                onChange={(e) => setCForm({ ...cForm, name: e.target.value })}
              />
              <input
                required
                className="field"
                placeholder="City (e.g. Lagos)"
                value={cForm.city}
                onChange={(e) => setCForm({ ...cForm, city: e.target.value })}
              />
              <input
                required
                className="field"
                placeholder="Area (e.g. Lekki)"
                value={cForm.area}
                onChange={(e) => setCForm({ ...cForm, area: e.target.value })}
              />
              <input
                required
                className="field"
                placeholder="Physical address"
                value={cForm.address}
                onChange={(e) => setCForm({ ...cForm, address: e.target.value })}
              />
              <input
                className="field uppercase"
                placeholder="CAC / RC Number"
                value={cForm.cacNumber}
                onChange={(e) => setCForm({ ...cForm, cacNumber: e.target.value })}
              />
              <input
                type="url"
                className="field"
                placeholder="Google Maps link or website"
                value={cForm.mapsUrl}
                onChange={(e) => setCForm({ ...cForm, mapsUrl: e.target.value })}
              />
              <input
                required
                type="number"
                className="field"
                placeholder="Default ticket price (₦)"
                value={cForm.basePrice}
                onChange={(e) => setCForm({ ...cForm, basePrice: e.target.value })}
              />
              <input
                className="field"
                placeholder="Paystack Subaccount (ACCT_..., optional)"
                value={cForm.paystackSubaccount}
                onChange={(e) => setCForm({ ...cForm, paystackSubaccount: e.target.value })}
              />
              <input
                className="field sm:col-span-2"
                placeholder="Amenities (comma-separated)"
                value={cForm.amenities}
                onChange={(e) => setCForm({ ...cForm, amenities: e.target.value })}
              />
            </div>
            <button type="submit" className="btn-primary">
              Add cinema
            </button>
          </form>

          <div className="glass rounded-3xl p-6">
            <h2 className="font-display text-xl font-bold">Promo codes</h2>
            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {promos.map((p) => (
                <div
                  key={p.code}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 p-3 text-sm"
                >
                  <div>
                    <p className="font-bold text-gold">{p.code}</p>
                    <p className="text-xs text-white/60">
                      {p.description} · {p.usesCount} uses
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void togglePromo(p)}
                    className="btn-ghost btn-sm"
                  >
                    {p.active ? "Disable" : "Enable"}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="glass rounded-3xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-xl font-bold">Cinema verification requests</h2>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  paymentMode === "paystack"
                    ? "bg-emerald-500/15 text-emerald-300"
                    : "bg-gold/15 text-gold"
                }`}
              >
                Checkout mode: {paymentMode === "paystack" ? "Live Paystack" : "Demo (set PAYSTACK_SECRET_KEY)"}
              </span>
            </div>

            {onboardResult && (
              <div className="mt-4 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-4 text-xs text-white/90">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-emerald-300">
                    Application #{onboardResult.leadId} onboarded!
                  </p>
                  <button
                    type="button"
                    onClick={() => setOnboardResult(null)}
                    className="text-white/60 underline hover:text-white"
                  >
                    Dismiss
                  </button>
                </div>
                {onboardResult.cinemas.length > 0 && (
                  <p className="mt-1">
                    Created cinema(s):{" "}
                    {onboardResult.cinemas.map((c) => `${c.name} (${c.id})`).join(", ")}
                  </p>
                )}
                {onboardResult.accounts.length > 0 && (
                  <div className="mt-2">
                    <p className="font-semibold text-white">Generated portal logins (share with cinema):</p>
                    <ul className="mt-1 space-y-0.5 font-mono">
                      {onboardResult.accounts.map((a, idx) => (
                        <li key={idx}>
                          [{a.role}] {a.email} · Signup link sent (expires in 7 days)
                          {a.inviteToken ? (
                            <span className="ml-2">
                              <a
                                href={`/portal/setup?token=${encodeURIComponent(a.inviteToken)}`}
                                className="text-gold underline"
                                target="_blank"
                                rel="noreferrer"
                              >
                                Setup link
                              </a>
                            </span>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            <div className="mt-4 space-y-3">
              {leads.length === 0 && <p className="text-sm text-white/55">No requests yet.</p>}
              {leads.map((l) => (
                <div
                  key={l.id}
                  className="rounded-2xl border border-white/10 bg-white/5 p-4 text-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-bold text-white">
                        #{l.id} · {l.registered_business_name || l.cinema}
                        {l.city ? ` (${l.area ? `${l.area}, ` : ""}${l.city})` : ""}
                      </p>
                      <p className="text-xs text-white/65">
                        Contact: {l.name} · {l.phone} {l.email ? `· ${l.email}` : ""}
                        {l.cac_number ? ` · CAC: ${l.cac_number}` : ""}
                        {l.halls_count ? ` · ${l.halls_count} hall(s)` : ""}
                      </p>
                      {l.created_at ? (
                        <p className="text-xs text-white/40">
                          Submitted {new Date(l.created_at).toLocaleString("en-NG")}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {l.status !== "onboarded" && (
                        <button
                          type="button"
                          disabled={approvingId === l.id}
                          onClick={() => void approveLead(l.id)}
                          className="rounded-lg bg-gold px-3 py-1.5 text-xs font-bold text-ink hover:bg-gold/90 disabled:opacity-50"
                        >
                          {approvingId === l.id ? "Onboarding..." : "Approve & Onboard"}
                        </button>
                      )}
                      <select
                        className="field w-auto text-xs"
                        value={l.status}
                        onChange={(e) => void updateLead(l.id, e.target.value)}
                      >
                        {["new", "contacted", "onboarded", "archived"].map((st) => (
                          <option key={st} value={st} className="bg-ink text-white">
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {l.has_cac_certificate && (
                      <a
                        href={`/api/portal/leads/${l.id}/document?type=cac`}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg border border-gold/40 bg-gold/10 px-2.5 py-1 text-xs font-medium text-gold hover:bg-gold/20"
                      >
                        View CAC Certificate ({l.cac_certificate_name || "file"})
                      </a>
                    )}
                    {l.has_signed_agreement && (
                      <a
                        href={`/api/portal/leads/${l.id}/document?type=agreement`}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg border border-gold/40 bg-gold/10 px-2.5 py-1 text-xs font-medium text-gold hover:bg-gold/20"
                      >
                        View Signed Agreement ({l.signed_agreement_name || "file"})
                      </a>
                    )}
                    {l.maps_url && (
                      <a
                        href={l.maps_url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-white/80 hover:bg-white/10"
                      >
                        Open venue link
                      </a>
                    )}
                  </div>

                  <details className="mt-3 rounded-xl border border-white/10 bg-black/20 p-3">
                    <summary className="cursor-pointer text-xs font-semibold text-gold">
                      View full verification details
                    </summary>
                    <div className="mt-3 grid gap-3 text-xs text-white/80 sm:grid-cols-2">
                      <div>
                        <p className="font-semibold text-white">Business &amp; Contacts</p>
                        <p>Business: {l.registered_business_name || l.cinema}</p>
                        <p>Business Phone/Email: {l.business_phone || "-"} · {l.business_email || "-"}</p>
                        <p>Owner/Director: {l.owner_name || "-"} · {l.owner_phone || "-"} · {l.owner_email || "-"}</p>
                        <p>Main Contact: {l.name} · {l.phone} · {l.email}</p>
                        <p>
                          Signatory: {l.signatory_name || "-"} ({l.signatory_role || "-"}) ·{" "}
                          {l.signatory_phone || "-"} · {l.signatory_email || "-"}
                        </p>
                      </div>

                      <div>
                        <p className="font-semibold text-white">Bank &amp; Operations</p>
                        <p>Bank: {l.bank_name || "-"}</p>
                        <p>Account: {l.account_number || "-"} ({l.account_name || "-"})</p>
                        <p>Ticket Prices: {l.ticket_prices || "-"}</p>
                        <p>Usual Showtimes: {l.usual_showtimes || "-"}</p>
                        <p>Online Seats: {l.online_seats_allocation || "-"}</p>
                      </div>

                      {l.branches && l.branches.length > 0 && (
                        <div className="sm:col-span-2">
                          <p className="font-semibold text-white">Branches ({l.branches.length})</p>
                          <ul className="mt-1 list-disc space-y-0.5 pl-4">
                            {l.branches.map((b, i) => (
                              <li key={i}>
                                {b.name} — {b.address}, {b.area}, {b.city}
                                {b.mapsUrl ? (
                                  <>
                                    {" "}
                                    (<a href={b.mapsUrl} target="_blank" rel="noreferrer" className="text-gold underline">map</a>)
                                  </>
                                ) : null}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {l.halls && l.halls.length > 0 && (
                        <div className="sm:col-span-2">
                          <p className="font-semibold text-white">Halls ({l.halls.length})</p>
                          <ul className="mt-1 list-disc space-y-0.5 pl-4">
                            {l.halls.map((h, i) => (
                              <li key={i}>
                                {h.branchName ? `${h.branchName} · ` : ""}{h.name}: {h.totalSeats} seats ·
                                Rows {h.rows} ({h.seatsPerRow}/row) · VIP: {h.vipRows || "None"} ·
                                Aisles: {h.aisles || "None"}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {l.scanners && l.scanners.length > 0 && (
                        <div className="sm:col-span-2">
                          <p className="font-semibold text-white">Scanning Staff ({l.scanners.length})</p>
                          <ul className="mt-1 list-disc space-y-0.5 pl-4">
                            {l.scanners.map((s, i) => (
                              <li key={i}>
                                {s.name} — {s.email} · {s.phone}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </details>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
