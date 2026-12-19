"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

function PortalAuthForm() {
  const router = useRouter();
  const params = useSearchParams();
  const initialTab = params.get("tab") === "register" ? "register" : "login";
  const [tab, setTab] = useState<"login" | "register">(initialTab);
  const [loginForm, setLoginForm] = useState({ email: "", password: "" });
  const [regForm, setRegForm] = useState({
    cinema: "",
    city: "",
    area: "",
    address: "",
    cacNumber: "",
    mapsUrl: "",
    hallsCount: "3",
    basePrice: "4000",
    name: "",
    phone: "",
    email: "",
    password: "",
  });
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submitLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/portal/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(loginForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not sign in.");
      router.push("/portal");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
      setLoading(false);
    }
  }

  async function submitRegister(e: React.FormEvent) {
    e.preventDefault();
    if (!acceptedTerms) {
      setError("Please accept the Terms & Conditions to create your cinema admin account.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/portal/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...regForm,
          hallsCount: Number(regForm.hallsCount),
          basePrice: Number(regForm.basePrice),
          acceptedTerms,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not create cinema account.");
      router.push("/portal");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create cinema account.");
      setLoading(false);
    }
  }

  const setR = (k: keyof typeof regForm) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setRegForm({ ...regForm, [k]: e.target.value });

  return (
    <div className="mx-auto max-w-lg px-4 py-14">
      <div className="glass-strong rounded-3xl p-6 sm:p-8">
        <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 p-1">
          <button
            type="button"
            onClick={() => {
              setTab("login");
              setError("");
            }}
            className={`flex-1 rounded-lg py-2 text-sm font-semibold transition ${
              tab === "login" ? "bg-gold text-ink" : "text-white/70 hover:text-white"
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("register");
              setError("");
            }}
            className={`flex-1 rounded-lg py-2 text-sm font-semibold transition ${
              tab === "register" ? "bg-gold text-ink" : "text-white/70 hover:text-white"
            }`}
          >
            Create cinema account
          </button>
        </div>

        <h1 className="mt-6 text-3xl font-bold">
          {tab === "login" ? "Cinema portal" : "Register your cinema"}
        </h1>
        <p className="mt-1 text-sm text-white/60">
          {tab === "login"
            ? "Sign in to manage movies, showtimes, box-office sales, and door scanning."
            : "Your account becomes your cinema's admin account to manage movies, showtimes, staff, and payouts."}
        </p>

        {tab === "login" ? (
          <form onSubmit={submitLogin} className="mt-6 space-y-3">
            <input
              required
              type="email"
              className="field"
              placeholder="Email"
              value={loginForm.email}
              onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
            />
            <input
              required
              type="password"
              className="field"
              placeholder="Password"
              value={loginForm.password}
              onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
            />
            <button disabled={loading} className="btn-primary w-full">
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>
        ) : (
          <form onSubmit={submitRegister} className="mt-6 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-white/50">
              Real-life cinema verification details
            </p>
            <input required className="field" placeholder="Registered cinema name" value={regForm.cinema} onChange={setR("cinema")} />
            <div className="grid gap-3 sm:grid-cols-2">
              <input required className="field" placeholder="City (e.g. Lagos)" value={regForm.city} onChange={setR("city")} />
              <input required className="field" placeholder="Area (e.g. Victoria Island)" value={regForm.area} onChange={setR("area")} />
            </div>
            <input required className="field" placeholder="Full physical street address" value={regForm.address} onChange={setR("address")} />
            <div className="grid gap-3 sm:grid-cols-2">
              <input required className="field uppercase" placeholder="CAC / RC Number (e.g. RC-123456)" value={regForm.cacNumber} onChange={setR("cacNumber")} />
              <input required type="number" min={1} max={30} className="field" placeholder="Screens / halls" value={regForm.hallsCount} onChange={setR("hallsCount")} />
            </div>
            <input required type="url" className="field" placeholder="Google Maps link or website (https://...)" value={regForm.mapsUrl} onChange={setR("mapsUrl")} />
            <input required type="number" min={500} max={100000} step={100} className="field" placeholder="Default ticket price (₦)" value={regForm.basePrice} onChange={setR("basePrice")} />

            <p className="pt-2 text-xs font-semibold uppercase tracking-wider text-white/50">
              Cinema admin account
            </p>
            <input required className="field" placeholder="Admin full name" value={regForm.name} onChange={setR("name")} />
            <div className="grid gap-3 sm:grid-cols-2">
              <input required type="tel" className="field" placeholder="Phone number" value={regForm.phone} onChange={setR("phone")} />
              <input required type="email" className="field" placeholder="Business email" value={regForm.email} onChange={setR("email")} />
            </div>
            <input required type="password" minLength={8} className="field" placeholder="Create password (min 8 chars)" value={regForm.password} onChange={setR("password")} />

            <label className="flex cursor-pointer items-start gap-2.5 pt-1 text-xs text-white/75">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-white/20 bg-white/10 accent-gold"
              />
              <span>
                I confirm this is a real, existing cinema and accept the{" "}
                <Link href="/terms" className="text-gold underline">
                  Terms &amp; Conditions
                </Link>{" "}
                (including the ₦25,000/month subscription and ₦1,000/ticket online fee).
              </span>
            </label>

            <button disabled={loading} className="btn-primary w-full">
              {loading ? "Creating cinema admin..." : "Create cinema admin account"}
            </button>
          </form>
        )}

        {error && (
          <p className="mt-4 rounded-xl border border-gold/40 bg-gold/10 p-3 text-sm text-gold">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

export default function PortalLoginPage() {
  return (
    <Suspense fallback={<p className="px-4 py-20 text-center text-white/60">Loading...</p>}>
      <PortalAuthForm />
    </Suspense>
  );
}
