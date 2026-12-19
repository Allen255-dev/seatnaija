"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

type Me = { staff: { name: string; role: string; isOwner?: boolean } };

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);
  const isLogin = pathname === "/portal/login";

  useEffect(() => {
    let off = false;
    fetch("/api/portal/me", { cache: "no-store" })
      .then(async (r) => {
        if (off) return;
        if (r.ok) setMe(await r.json());
        else {
          setMe(null);
          if (!isLogin) router.replace("/portal/login");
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
    router.push("/portal/login");
  }

  if (isLogin) return <>{children}</>;
  if (!ready || !me) return <p className="px-4 py-24 text-center text-white/60">Loading...</p>;

  const tab = (href: string, label: string) => (
    <Link
      href={href}
      className={`chip ${pathname === href ? "chip-active" : ""}`}
    >
      {label}
    </Link>
  );

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="glass flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3 pl-5">
        <div>
          <p className="font-display text-lg font-bold">Cinema portal</p>
          <p className="text-xs text-white/50">
            {me.staff.name},{" "}
            {me.staff.role === "admin"
              ? "platform admin"
              : me.staff.isOwner
              ? "cinema admin"
              : "cinema staff"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {tab("/portal", "Overview")}
          {tab("/portal/schedule", "Movies & Times")}
          {tab("/portal/box-office", "Standing table")}
          {tab("/portal/scan", "Scan tickets")}
          {tab("/portal/manage", "Settings")}
          <button onClick={signOut} className="chip">
            Sign out
          </button>
        </div>
      </div>
      <div className="mt-8">{children}</div>
    </div>
  );
}
