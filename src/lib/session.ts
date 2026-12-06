// An anonymous id for this browser. It owns the seat holds until accounts exist.
export function getSessionId(): string {
  const make = () =>
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : "s-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
  try {
    let id = localStorage.getItem("seatnaija:session");
    if (!id || id.length < 8) {
      id = make();
      localStorage.setItem("seatnaija:session", id);
    }
    return id;
  } catch {
    return make();
  }
}
