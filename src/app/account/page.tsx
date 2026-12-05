"use client";

import { useState } from "react";

export default function AccountPage() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [done, setDone] = useState(false);

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="glass-strong rounded-3xl p-8">
        <h1 className="text-3xl font-extrabold tracking-tight">
          {mode === "signin" ? "Welcome back" : "Create your account"}
        </h1>

        <form
          className="mt-6 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            setDone(true);
          }}
        >
          {mode === "signup" && <input required className="field" placeholder="Full name" />}
          <input required type="email" className="field" placeholder="Email" />
          <input required type="password" className="field" placeholder="Password" />
          <button className="btn-primary w-full">
            {mode === "signin" ? "Sign in" : "Sign up"}
          </button>
        </form>

        {done && (
          <p className="mt-4 rounded-xl border border-gold/40 bg-gold/10 p-3 text-sm text-gold">
            Accounts are not connected yet. They will work once the backend is built.
          </p>
        )}

        <p className="mt-6 text-center text-sm text-white/60">
          {mode === "signin" ? "New here?" : "Already have an account?"}{" "}
          <button
            onClick={() => {
              setMode(mode === "signin" ? "signup" : "signin");
              setDone(false);
            }}
            className="font-semibold text-brand hover:underline"
          >
            {mode === "signin" ? "Create an account" : "Sign in"}
          </button>
        </p>
      </div>
    </div>
  );
}
