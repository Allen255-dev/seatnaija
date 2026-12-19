"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

type Me = { staff: { name: string; email: string; role: string } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);
  const isLogin = pathname === "/admin/login";

  useEffect(() => {
    let off = false;
    fetch("/api/portal/me", { cache: "no-store" })
      .then(async (r) => {
        if (off) return;
        if (r.ok) {
          setMe(await r.json());
        } else {
          setMe(null);
          if (!isLogin) router.replace("/admin/login");
        }
        setReady(true);
      })
      .catch(() => !off && setReady(true));
    return () => {
      off = true;
    };
  }, [pathname, isLogin, router]);

  async function signOut() {
    await fetch("/api/portal/logout", { method: "POST" });
    setMe(null);
    router.push("/admin/login");
  }

  if (isLogin) return <>{children}</>;
  if (!ready || !me) return <p className="px-4 py-24 text-center text-white/60">Loading Owner Console...</p>;

  if (me.staff.role !== "admin") {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <div className="glass-strong rounded-3xl p-8">
          <h1 className="font-display text-2xl font-bold text-gold">Platform Owner Access Required</h1>
          <p className="mt-2 text-sm text-white/70">
            You are currently signed in as a cinema account ({me.staff.email}). Only SeatNaija
            platform administrators can access the Owner Console.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/portal" className="btn-primary">
              Go to Cinema Portal
            </Link>
            <button type="button" onClick={signOut} className="btn-ghost">
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="glass-strong flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 pl-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-gold">
            SeatNaija Owner Console
          </p>
          <p className="font-display text-lg font-bold text-white">
            {me.staff.name} <span className="text-xs font-normal text-white/50">({me.staff.email})</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/portal/schedule" className="chip">
            Showtime Scheduler
          </Link>
          <Link href="/portal" className="chip">
            Cinema Portal
          </Link>
          <button type="button" onClick={signOut} className="chip">
            Sign out
          </button>
        </div>
      </div>
      <div className="mt-8">{children}</div>
    </div>
  );
}
