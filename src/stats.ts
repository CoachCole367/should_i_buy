export type HistoryEntry = {
  pricePerUnit: number;
  quantity: number;
  timestamp: number; // seconds
  hq?: boolean;
};

export function median(nums: number[]): number | "" {
  if (!nums.length) return "";
  const a = nums.slice().sort((x, y) => x - y);
  const mid = Math.floor(a.length / 2);
  return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2;
}

export function percentile(nums: number[], p: number): number | "" {
  if (!nums.length) return "";
  const a = nums.slice().sort((x, y) => x - y);
  const idx = (a.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return a[lo];
  return a[lo] + (a[hi] - a[lo]) * (idx - lo);
}

// Simple linear regression slope for points (x=1..n, y=yVals[i])
export function slope(yVals: number[]): number {
  const n = yVals.length;
  if (n < 2) return 0;

  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;
  for (let i = 0; i < n; i++) {
    const x = i + 1;
    const y = yVals[i];
    sumX += x;
    sumY += y;
    sumXY += x * y;
    sumXX += x * x;
  }
  const denom = n * sumXX - sumX * sumX;
  return denom === 0 ? 0 : (n * sumXY - sumX * sumY) / denom;
}

export function utcDay(tsSeconds: number): string {
  // YYYY-MM-DD in UTC
  return new Date(tsSeconds * 1000).toISOString().slice(0, 10);
}

export function dailyMedians(entries: HistoryEntry[]): number[] {
  const byDay = new Map<string, number[]>();
  for (const e of entries) {
    if (!Number.isFinite(e.timestamp)) continue;
    const day = utcDay(e.timestamp);
    const arr = byDay.get(day) ?? [];
    arr.push(e.pricePerUnit);
    byDay.set(day, arr);
  }
  const days = Array.from(byDay.keys()).sort();
  const out: number[] = [];
  for (const d of days) {
    const m = median(byDay.get(d) ?? []);
    out.push(typeof m === "number" ? m : 0);
  }
  return out;
}

export function buildSalesDailyTable(entries: HistoryEntry[]): unknown[][] {
  const header = [["date", "median_ppu", "avg_ppu_wtd", "min_ppu", "max_ppu", "units_sold", "sales_count"]];
  if (!entries.length) return header;

  const byDay = new Map<string, {
    prices: number[];
    min: number;
    max: number;
    units: number;
    count: number;
    wsum: number;
  }>();

  for (const e of entries) {
    const day = utcDay(e.timestamp);
    const g = byDay.get(day) ?? { prices: [], min: Infinity, max: -Infinity, units: 0, count: 0, wsum: 0 };
    g.prices.push(e.pricePerUnit);
    g.min = Math.min(g.min, e.pricePerUnit);
    g.max = Math.max(g.max, e.pricePerUnit);
    g.units += e.quantity;
    g.count += 1;
    g.wsum += e.pricePerUnit * e.quantity;
    byDay.set(day, g);
  }

  const daysSorted = Array.from(byDay.keys()).sort();
  const out: unknown[][] = [...header];

  for (const day of daysSorted) {
    const g = byDay.get(day)!;
    const med = median(g.prices);
    const avgW = g.units > 0 ? g.wsum / g.units : "";
    out.push([day, med, avgW, g.min, g.max, g.units, g.count]);
  }

  return out;
}