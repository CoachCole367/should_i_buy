const UNI_BASE = "https://universalis.app/api/v2";

const UNI_SCOPE_ALIASES: Record<string, string> = {
  "NA": "North-America",
  "NORTH AMERICA": "North-America",
  "NORTH-AMERICA": "North-America",
  "AMERICA": "North-America",
};

export function normalizeScope(scope: string | null): string {
  const raw = String(scope ?? "").trim();
  if (!raw) return "North-America";
  const key = raw.toUpperCase();
  return UNI_SCOPE_ALIASES[key] || raw;
}

export async function fetchJson<T>(url: string, ttlSeconds = 180): Promise<T | null> {
  const res = await fetch(url, {
    // Cache upstream responses at Cloudflare edge
    cf: { cacheEverything: true, cacheTtl: ttlSeconds },
  } as RequestInit);

  if (!res.ok) return null;
  try {
    return await res.json<T>();
  } catch {
    return null;
  }
}

export function currentUrl(scope: string, itemId: string, hq: boolean, fields: string): string {
  const s = encodeURIComponent(scope);
  const id = encodeURIComponent(itemId);
  const params = new URLSearchParams();
  params.set("listings", "1");
  if (hq) params.set("hq", "true");
  params.set("fields", fields);
  return `${UNI_BASE}/${s}/${id}?${params.toString()}`;
}

export function historyUrl(scope: string, itemId: string, days: number, fields: string): string {
  const s = encodeURIComponent(scope);
  const id = encodeURIComponent(itemId);
  const within = Math.max(1, Math.floor(days)) * 86400;
  const params = new URLSearchParams();
  params.set("entriesWithin", String(within));
  params.set("fields", fields);
  return `${UNI_BASE}/history/${s}/${id}?${params.toString()}`;
}