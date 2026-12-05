const GLOWS = [
  "radial-gradient(120% 80% at 15% 0%, rgba(37,240,140,0.28), transparent 60%), linear-gradient(165deg, #0a1411 0%, #05070a 75%)",
  "radial-gradient(120% 80% at 85% 0%, rgba(223,226,27,0.2), transparent 60%), linear-gradient(165deg, #12130a 0%, #05070a 75%)",
  "radial-gradient(90% 60% at 10% 0%, rgba(37,240,140,0.22), transparent 60%), radial-gradient(90% 60% at 100% 100%, rgba(223,226,27,0.14), transparent 60%), #07090d",
];

export function glowFor(seed: string): { background: string } {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return { background: GLOWS[h % GLOWS.length] };
}
