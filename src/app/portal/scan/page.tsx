"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { portalFetch } from "@/lib/portalClient";

type Info = {
  ref: string;
  name: string;
  movie: string;
  cinema: string;
  hall: string;
  format: string;
  time: string;
  date: string;
  seats: string[];
};
type Result = {
  result:
    | "valid"
    | "already_used"
    | "wrong_day"
    | "wrong_cinema"
    | "not_paid"
    | "not_found"
    | "invalid"
    | "error";
  info?: Info;
  checkedInAt?: number;
};

const REASONS: Record<string, string> = {
  already_used: "This ticket was already used.",
  wrong_day: "This ticket is for a different day.",
  wrong_cinema: "This ticket is for a different cinema.",
  not_paid: "This ticket has not been paid for.",
  not_found: "No ticket matches this code.",
  invalid: "This is not a SeatNaija ticket code.",
  error: "Could not reach the server. Check the connection and try again.",
};

export default function ScanPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const busyRef = useRef(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [manual, setManual] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [lastCode, setLastCode] = useState("");
  const [working, setWorking] = useState(false);

  const check = useCallback(async (code: string, force = false) => {
    busyRef.current = true;
    setWorking(true);
    setLastCode(code);
    try {
      const res = await portalFetch("/api/portal/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, force }),
      });
      const data = (await res.json()) as Result;
      setResult(data);
      if (data.result === "valid" && navigator.vibrate) navigator.vibrate(150);
    } catch (e) {
      if (!(e instanceof Error && e.message === "unauthorized")) setResult({ result: "error" });
    }
    setWorking(false);
  }, []);

  async function startCamera() {
    setCameraError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      const v = videoRef.current;
      if (!v) return;
      v.srcObject = stream;
      await v.play();
      setCameraOn(true);
    } catch {
      setCameraError(
        "Could not open the camera. Allow camera access (the page must be https or localhost), or type the ticket code below."
      );
    }
  }

  useEffect(() => {
    if (!cameraOn) return;
    let raf = 0;
    let last = 0;
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      if (busyRef.current || t - last < 200) return;
      last = t;
      const v = videoRef.current;
      const c = canvasRef.current;
      if (!v || !c || v.readyState < 2 || !v.videoWidth) return;
      const w = 480;
      const h = Math.round((v.videoHeight / v.videoWidth) * w);
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(v, 0, 0, w, h);
      const img = ctx.getImageData(0, 0, w, h);
      const code = jsQR(img.data, w, h, { inversionAttempts: "dontInvert" });
      if (code?.data) check(code.data);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [cameraOn, check]);

  useEffect(() => {
    return () => streamRef.current?.getTracks().forEach((t) => t.stop());
  }, []);

  function next() {
    setResult(null);
    setManual("");
    busyRef.current = false;
  }

  const ok = result?.result === "valid";

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="text-3xl font-bold sm:text-4xl">Scan tickets</h1>
      <p className="mt-1 text-white/55">
        Point the camera at the QR code on the guest&apos;s ticket.
      </p>

      {result ? (
        <div
          className={`mt-6 rounded-3xl border p-6 ${
            ok ? "border-brand/60 bg-brand/15" : "border-gold/50 bg-gold/10"
          }`}
        >
          <p className={`font-display text-4xl font-bold ${ok ? "text-brand" : "text-gold"}`}>
            {ok ? "ADMIT" : "DO NOT ADMIT"}
          </p>
          {!ok && <p className="mt-1 text-white/80">{REASONS[result.result]}</p>}
          {result.result === "already_used" && result.checkedInAt && (
            <p className="text-sm text-white/60">
              Scanned at{" "}
              {new Date(result.checkedInAt).toLocaleTimeString("en-NG", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          )}

          {result.info && (
            <dl className="mt-5 grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-white/50">Guest</dt>
                <dd className="font-semibold">{result.info.name}</dd>
              </div>
              <div>
                <dt className="text-white/50">Seats</dt>
                <dd className="font-display text-xl font-bold">{result.info.seats.join(", ")}</dd>
              </div>
              <div>
                <dt className="text-white/50">Movie</dt>
                <dd className="font-semibold">{result.info.movie}</dd>
              </div>
              <div>
                <dt className="text-white/50">Show</dt>
                <dd className="font-semibold">
                  {result.info.date}, {result.info.time}
                </dd>
              </div>
              <div>
                <dt className="text-white/50">Hall</dt>
                <dd>
                  {result.info.hall}, {result.info.format}
                </dd>
              </div>
              <div>
                <dt className="text-white/50">Cinema</dt>
                <dd>{result.info.cinema}</dd>
              </div>
            </dl>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <button onClick={next} className="btn-primary">
              Scan next ticket
            </button>
            {result.result === "wrong_day" && (
              <button onClick={() => check(lastCode, true)} className="chip">
                Check in anyway
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="glass relative mt-6 overflow-hidden rounded-3xl">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`aspect-square w-full object-cover ${cameraOn ? "" : "hidden"}`}
            />
            {cameraOn && (
              <div className="pointer-events-none absolute inset-8 rounded-2xl border-2 border-brand/80" />
            )}
            {!cameraOn && (
              <div className="flex aspect-square flex-col items-center justify-center gap-4 p-8 text-center">
                <p className="text-white/65">The camera is off.</p>
                <button onClick={startCamera} className="btn-primary">
                  Start camera
                </button>
              </div>
            )}
            {working && (
              <div className="absolute inset-0 flex items-center justify-center bg-ink/70 text-white/80">
                Checking...
              </div>
            )}
          </div>
          <canvas ref={canvasRef} className="hidden" />
          {cameraError && (
            <p className="mt-3 rounded-xl border border-gold/40 bg-gold/10 p-3 text-sm text-gold">
              {cameraError}
            </p>
          )}

          <form
            className="glass mt-6 flex gap-2 rounded-2xl p-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (manual.trim()) check(manual.trim());
            }}
          >
            <input
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              placeholder="Or type the ticket code, for example SN-K7P2XQ9M4T"
              className="field"
              autoCapitalize="characters"
            />
            <button className="btn-primary btn-sm shrink-0">Check</button>
          </form>
        </>
      )}
    </div>
  );
}
