import { csvResponse } from "../../src/csv";
import { getNumberParam, getParam, getUpperParam } from "../../src/params";
import { dailyMedians, HistoryEntry, median, percentile, slope as slopeFn } from "../../src/stats";
import { fetchJson, historyUrl, normalizeScope } from "../../src/universalis";

type UniHistory = {
  entries?: Array<{
    pricePerUnit?: number;
    quantity?: number;
    timestamp?: number;
    hq?: boolean;
  }>;
};

export const onRequest: PagesFunction = async (context) => {
  const url = new URL(context.request.url);

  const scope = normalizeScope(getParam(url, "scope"));
  const itemId = String(getParam(url, "itemId") ?? "").trim();
  const days = Math.max(1, Math.floor(getNumberParam(url, "days", 30)));
  const hqMode = getUpperParam(url, "hqMode", "ALL"); // ALL | HQ | NQ
  const metric = getUpperParam(url, "metric", "MEDIAN"); // MEDIAN | P20 | SLOPE | AVG | MIN | MAX | COUNT | UNITS

  if (!itemId) return csvResponse([[""]]);

  const uniUrl = historyUrl(scope, itemId, days, "entries.pricePerUnit,entries.quantity,entries.timestamp,entries.hq");
  const data = await fetchJson<UniHistory>(uniUrl, 180);
  const entriesRaw = Array.isArray(data?.entries) ? data.entries : [];
  if (!entriesRaw.length) return csvResponse([[""]]);

  const entries: HistoryEntry[] = entriesRaw
    .filter((e) => typeof e?.pricePerUnit === "number" && typeof e?.quantity === "number" && typeof e?.timestamp === "number")
    .map((e) => ({
      pricePerUnit: e.pricePerUnit as number,
      quantity: e.quantity as number,
      timestamp: e.timestamp as number,
      hq: Boolean(e.hq),
    }))
    .filter((e) => {
      if (hqMode === "HQ") return !!e.hq;
      if (hqMode === "NQ") return !e.hq;
      return true;
    });

  if (!entries.length) return csvResponse([[""]]);

  const prices = entries.map((e) => e.pricePerUnit);
  const count = prices.length;
  const units = entries.reduce((a, e) => a + e.quantity, 0);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const avg = prices.reduce((a, v) => a + v, 0) / count;
  const med = median(prices);
  const p20 = percentile(prices, 0.2);

  const dm = dailyMedians(entries);
  const slope = dm.length >= 2 ? slopeFn(dm) : 0;

  let out: number | "" = typeof med === "number" ? med : "";
  switch (metric) {
    case "MEDIAN":
      out = typeof med === "number" ? med : "";
      break;
    case "P20":
      out = typeof p20 === "number" ? p20 : "";
      break;
    case "SLOPE":
      out = slope;
      break;
    case "AVG":
      out = avg;
      break;
    case "MIN":
      out = min;
      break;
    case "MAX":
      out = max;
      break;
    case "COUNT":
      out = count;
      break;
    case "UNITS":
      out = units;
      break;
    default:
      out = typeof med === "number" ? med : "";
  }

  return csvResponse([[out]]);
};