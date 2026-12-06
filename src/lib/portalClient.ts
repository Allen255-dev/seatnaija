// fetch wrapper for portal pages: sends signed-out staff to the login page.
export async function portalFetch(url: string, init?: RequestInit) {
  const res = await fetch(url, { cache: "no-store", ...init });
  if (res.status === 401) {
    window.location.href = "/portal/login";
    throw new Error("unauthorized");
  }
  return res;
}
