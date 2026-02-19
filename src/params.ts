export function getParam(url: URL, key: string): string | null {
  const v = url.searchParams.get(key);
  if (v === null) return null;
  const t = v.trim();
  return t.length ? t : null;
}

export function getNumberParam(url: URL, key: string, fallback: number): number {
  const raw = getParam(url, key);
  if (!raw) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

export function getBoolParam(url: URL, key: string, fallback = false): boolean {
  const raw = getParam(url, key);
  if (!raw) return fallback;
  const v = raw.toLowerCase();
  return v === "1" || v === "true" || v === "yes" || v === "y" || v === "on";
}

export function getUpperParam(url: URL, key: string, fallback: string): string {
  const raw = getParam(url, key);
  return (raw ?? fallback).toUpperCase();
}