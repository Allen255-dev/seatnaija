"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useBooking } from "@/context/BookingContext";

export default function PaymentCallbackPage() {
  const router = useRouter();
  const { addTicketRef, clearBooking } = useBooking();
  const [message, setMessage] = useState("Confirming your payment...");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reference = params.get("reference") || params.get("trxref") || "";
    if (!reference) {
      const t = setTimeout(() => {
        setFailed(true);
        setMessage("We could not find a payment reference.");
      }, 0);
      return () => clearTimeout(t);
    }

    let cancelled = false;

    async function run(attempt: number) {
      try {
        const res = await fetch("/api/payments/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reference }),
        });
        const data = await res.json();
        if (cancelled) return;

        if (res.ok) {
          addTicketRef(data.ref);
          clearBooking();
          router.replace(`/t/${data.ref}`);
          return;
        }
        if (data.pending && attempt < 6) {
          setMessage("Waiting for your bank to confirm. This can take a moment...");
          setTimeout(() => run(attempt + 1), 3000);
          return;
        }
        setFailed(true);
        setMessage(
          data.pending
            ? "We have not received confirmation yet. If money left your account, your ticket will be ready within a few minutes. Use Find my ticket to check."
            : data.error ?? "Something went wrong confirming your payment."
        );
      } catch {
        if (!cancelled) {
          setFailed(true);
          setMessage("Could not reach the server. Check your connection and refresh this page.");
        }
      }
    }

    run(0);
    return () => {
      cancelled = true;
    };
  }, [addTicketRef, clearBooking, router]);

  return (
    <div className="mx-auto max-w-md px-4 py-24">
      <div className="glass-strong rounded-3xl p-8 text-center">
        {!failed && (
          <div className="mx-auto mb-5 h-10 w-10 animate-spin rounded-full border-4 border-white/15 border-t-brand" />
        )}
        <h1 className="text-2xl font-bold">{failed ? "Payment not confirmed" : "Almost there"}</h1>
        <p className="mt-2 text-white/65">{message}</p>
        {failed && (
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/checkout" className="btn-primary btn-sm">
              Back to checkout
            </Link>
            <Link href="/find-ticket" className="chip">
              Find my ticket
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
