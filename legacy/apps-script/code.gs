/**
 * Universalis -> Google Sheets and Apps Script web app helpers.
 *
 * Spreadsheet functions:
 *  - =UNI_LOWEST("North-America", 22528, FALSE)
 *  - =UNI_LOWEST_WORLD("North-America", 22528, FALSE)   -> spills [price, world]
 *  - =UNI_HIST("North-America", 22528, 30, "ALL", "MEDIAN")
 *  - =UNI_HIST("North-America", 22528, 30, "ALL", "P20")
 *  - =UNI_HIST("North-America", 22528, 30, "ALL", "SLOPE")
 *  - =UNI_SALES_DAILY("North-America", 22528, 30, "ALL") -> table of daily stats
 *
 * Web app:
 *  - Deploy as a web app and enter an item ID to get a clean report.
 */

const UNI_BASE = "https://universalis.app/api/v2";

const UNI_WEB_DEFAULTS = Object.freeze({
  scope: "North-America",
  days: 30,
  hqListings: false,
  hqMode: "ALL",
});

// Optional aliases (type "NA" and it resolves to "North-America")
const UNI_SCOPE_ALIASES = {
  NA: "North-America",
  "NORTH AMERICA": "North-America",
  "NORTH-AMERICA": "North-America",
  AMERICA: "North-America",
};

function doGet() {
  return HtmlService.createHtmlOutputFromFile("index")
    .setTitle("Should I Buy")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * Web app server endpoint.
 * Accepts just itemId for now; optional second arg exists for future expansion.
 */
function getItemReport(itemId, options) {
  const opts = options || {};
  const id = normalizeItemId_(itemId);
  const scope = normalizeScope_(opts.scope || UNI_WEB_DEFAULTS.scope);
  const days = normalizeDays_(opts.days || UNI_WEB_DEFAULTS.days);
  const hqListings = Boolean(opts.hqListings ?? UNI_WEB_DEFAULTS.hqListings);
  const hqMode = normalizeHqMode_(opts.hqMode || UNI_WEB_DEFAULTS.hqMode);

  const lowest = fetchLowestListing_(scope, id, hqListings);
  const entries = fetchHistoryEntries_(scope, id, days);
  const filtered = filterHistoryEntries_(entries, hqMode);
  const summary = summarizeHistory_(filtered);
  const daily = buildDailyRows_(filtered);
  const signal = buildSignal_(lowest.price, summary);

  return {
    ok: true,
    fetchedAtIso: new Date().toISOString(),
    itemId: id,
    scope,
    days,
    hqListings,
    hqMode,
    lowest,
    summary,
    signal,
    daily,
  };
}

function UNI_LOWEST(scope, itemId, hq) {
  try {
    const s = normalizeScope_(scope);
    const id = normalizeItemId_(itemId);
    const lowest = fetchLowestListing_(s, id, Boolean(hq));
    return lowest.price === null ? "" : lowest.price;
  } catch (e) {
    return "";
  }
}

// Spills to 2 cells: price + which world had that lowest listing.
function UNI_LOWEST_WORLD(scope, itemId, hq) {
  try {
    const s = normalizeScope_(scope);
    const id = normalizeItemId_(itemId);
    const lowest = fetchLowestListing_(s, id, Boolean(hq));
    return [[lowest.price === null ? "" : lowest.price, lowest.worldName || ""]];
  } catch (e) {
    return [["", ""]];
  }
}

/**
 * Summary stats from sale history.
 *
 * metrics:
 *  - MEDIAN : median pricePerUnit over window
 *  - P20    : 20th percentile
 *  - SLOPE  : slope of daily medians (negative = trending down)
 *  - AVG    : simple average of pricePerUnit
 *  - MIN/MAX
 *  - COUNT  : number of sales entries included
 *  - UNITS  : total quantity sold across entries
 */
function UNI_HIST(scope, itemId, days, hqMode, metric) {
  try {
    const s = normalizeScope_(scope);
    const id = normalizeItemId_(itemId);
    const d = normalizeDays_(days || 30);
    const mode = normalizeHqMode_(hqMode || "ALL");
    const m = String(metric || "MEDIAN").toUpperCase();

    const entries = fetchHistoryEntries_(s, id, d);
    const filtered = filterHistoryEntries_(entries, mode);
    const summary = summarizeHistory_(filtered);
    if (!summary.hasData) return "";

    switch (m) {
      case "MEDIAN":
        return summary.median;
      case "P20":
        return summary.p20;
      case "SLOPE":
        return summary.slope;
      case "AVG":
        return summary.avg;
      case "MIN":
        return summary.min;
      case "MAX":
        return summary.max;
      case "COUNT":
        return summary.count;
      case "UNITS":
        return summary.units;
      default:
        return summary.median;
    }
  } catch (e) {
    return "";
  }
}

/**
 * Returns a daily table (oldest -> newest):
 * [date, median_ppu, avg_ppu_weighted, min_ppu, max_ppu, units_sold, sales_count]
 *
 * Example:
 *  =UNI_SALES_DAILY("North-America", 22528, 30, "ALL")
 */
function UNI_SALES_DAILY(scope, itemId, days, hqMode) {
  try {
    const s = normalizeScope_(scope);
    const id = normalizeItemId_(itemId);
    const d = normalizeDays_(days || 30);
    const mode = normalizeHqMode_(hqMode || "ALL");

    const header = [[
      "date",
      "median_ppu",
      "avg_ppu_wtd",
      "min_ppu",
      "max_ppu",
      "units_sold",
      "sales_count",
    ]];

    const entries = fetchHistoryEntries_(s, id, d);
    const filtered = filterHistoryEntries_(entries, mode);
    const rows = buildDailyRows_(filtered);
    if (!rows.length) return header;

    return header.concat(rows.map(r => [
      r.date,
      r.medianPpu,
      r.avgPpuWeighted,
      r.minPpu,
      r.maxPpu,
      r.unitsSold,
      r.salesCount,
    ]));
  } catch (e) {
    return [["ERROR", String(e)]];
  }
}

// -------------------- API + report helpers --------------------

function fetchLowestListing_(scope, itemId, hq) {
  const url =
    `${UNI_BASE}/${encodeURIComponent(scope)}/${encodeURIComponent(itemId)}` +
    `?listings=1${hq ? "&hq=true" : ""}` +
    "&fields=listings.pricePerUnit,listings.worldName";

  const obj = uniFetchJson_(url);
  if (!obj.listings || !obj.listings.length) {
    return { price: null, worldName: "" };
  }

  const listing = obj.listings[0] || {};
  const price = typeof listing.pricePerUnit === "number" ? listing.pricePerUnit : null;
  const worldName = String(listing.worldName || "");
  return { price, worldName };
}

function fetchHistoryEntries_(scope, itemId, days) {
  const within = Math.floor(days * 86400);
  const url =
    `${UNI_BASE}/history/${encodeURIComponent(scope)}/${encodeURIComponent(itemId)}` +
    `?entriesWithin=${within}` +
    "&fields=entries.pricePerUnit,entries.quantity,entries.timestamp,entries.hq";

  const data = uniFetchJson_(url);
  return Array.isArray(data.entries) ? data.entries : [];
}

function filterHistoryEntries_(entries, hqMode) {
  const mode = normalizeHqMode_(hqMode);
  return entries.filter(e => {
    if (!e) return false;
    if (typeof e.pricePerUnit !== "number") return false;
    if (typeof e.quantity !== "number") return false;
    if (mode === "HQ" && !e.hq) return false;
    if (mode === "NQ" && e.hq) return false;
    return true;
  });
}

function summarizeHistory_(entries) {
  if (!entries.length) {
    return {
      hasData: false,
      median: null,
      p20: null,
      slope: 0,
      avg: null,
      min: null,
      max: null,
      count: 0,
      units: 0,
    };
  }

  const prices = entries.map(e => e.pricePerUnit);
  const count = prices.length;
  const units = entries.reduce((sum, e) => sum + e.quantity, 0);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const avg = prices.reduce((sum, price) => sum + price, 0) / count;
  const median = median_(prices);
  const p20 = percentile_(prices, 0.2);

  const dailyMedians = dailyMedians_(entries);
  const slope = dailyMedians.length >= 2 ? slope_(dailyMedians) : 0;

  return {
    hasData: true,
    median,
    p20,
    slope,
    avg,
    min,
    max,
    count,
    units,
  };
}

function buildDailyRows_(entries) {
  if (!entries.length) return [];

  const byDay = new Map();
  for (const e of entries) {
    const ts = Number(e.timestamp);
    if (!Number.isFinite(ts)) continue;

    const day = Utilities.formatDate(
      new Date(ts * 1000),
      Session.getScriptTimeZone(),
      "yyyy-MM-dd"
    );

    if (!byDay.has(day)) {
      byDay.set(day, {
        prices: [],
        min: Infinity,
        max: -Infinity,
        units: 0,
        count: 0,
        weightedPriceTotal: 0,
      });
    }

    const group = byDay.get(day);
    group.prices.push(e.pricePerUnit);
    group.min = Math.min(group.min, e.pricePerUnit);
    group.max = Math.max(group.max, e.pricePerUnit);
    group.units += e.quantity;
    group.count += 1;
    group.weightedPriceTotal += e.pricePerUnit * e.quantity;
  }

  return Array.from(byDay.keys())
    .sort()
    .map(day => {
      const g = byDay.get(day);
      const avgPpuWeighted = g.units > 0 ? g.weightedPriceTotal / g.units : null;
      return {
        date: day,
        medianPpu: median_(g.prices),
        avgPpuWeighted,
        minPpu: g.min,
        maxPpu: g.max,
        unitsSold: g.units,
        salesCount: g.count,
      };
    });
}

function buildSignal_(lowestPrice, summary) {
  if (lowestPrice === null) {
    return {
      tone: "neutral",
      label: "No active listing",
      reason: "No current listing was returned for this item in the selected scope.",
    };
  }

  if (!summary.hasData) {
    return {
      tone: "neutral",
      label: "No recent history",
      reason: "There are no recent sales in this window, so there is nothing to compare against.",
    };
  }

  if (lowestPrice <= summary.p20) {
    return {
      tone: "good",
      label: "Strong buy zone",
      reason: "Current listing is at or below the 20th percentile of recent sale prices.",
    };
  }

  if (lowestPrice <= summary.median) {
    return {
      tone: "good",
      label: "Reasonable buy",
      reason: "Current listing is below the 30-day median sale price.",
    };
  }

  if (summary.slope < 0) {
    return {
      tone: "warn",
      label: "Maybe wait",
      reason: "Price is above median while daily medians are trending downward.",
    };
  }

  return {
    tone: "warn",
    label: "Likely overpriced",
    reason: "Price is above median and recent trend is not dropping.",
  };
}

// -------------------- core helpers --------------------

function normalizeScope_(scope) {
  const raw = String(scope ?? "").trim();
  if (!raw) return UNI_WEB_DEFAULTS.scope;
  const key = raw.toUpperCase();
  return UNI_SCOPE_ALIASES[key] || raw;
}

function normalizeItemId_(itemId) {
  const id = String(itemId ?? "").trim();
  if (!id) throw new Error("Item ID is required.");
  if (!/^\d+$/.test(id)) throw new Error("Item ID must be numeric.");
  return id;
}

function normalizeDays_(days) {
  const n = Number(days);
  if (!Number.isFinite(n)) return UNI_WEB_DEFAULTS.days;
  return Math.max(1, Math.floor(n));
}

function normalizeHqMode_(hqMode) {
  const mode = String(hqMode || "ALL").trim().toUpperCase();
  if (mode === "HQ" || mode === "NQ" || mode === "ALL") return mode;
  return "ALL";
}

function uniFetchJson_(url) {
  const cache = CacheService.getScriptCache();
  const cached = cache.get(url);
  if (cached) return JSON.parse(cached);

  const res = UrlFetchApp.fetch(url, {
    muteHttpExceptions: true,
    headers: { "User-Agent": "GoogleAppsScript (Universalis Sheets)" },
  });

  const code = res.getResponseCode();
  const text = res.getContentText();
  if (code !== 200) {
    throw new Error(`Universalis HTTP ${code}: ${text.slice(0, 200)}`);
  }

  // Short cache so repeated checks do not hammer the API.
  if (text.length < 90000) cache.put(url, text, 180); // 3 minutes

  return JSON.parse(text);
}

function median_(arr) {
  if (!arr.length) return null;
  const sorted = arr.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

function percentile_(arr, p) {
  if (!arr.length) return null;
  const sorted = arr.slice().sort((a, b) => a - b);
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

function dailyMedians_(entries) {
  const byDay = new Map();
  for (const e of entries) {
    const ts = Number(e.timestamp);
    if (!Number.isFinite(ts)) continue;
    const day = Utilities.formatDate(
      new Date(ts * 1000),
      Session.getScriptTimeZone(),
      "yyyy-MM-dd"
    );
    if (!byDay.has(day)) byDay.set(day, []);
    byDay.get(day).push(e.pricePerUnit);
  }

  return Array.from(byDay.keys())
    .sort()
    .map(day => median_(byDay.get(day)));
}

function slope_(yVals) {
  const n = yVals.length;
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
