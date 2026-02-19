import { csvResponse } from "../../src/csv";
import { getNumberParam, getParam, getUpperParam } from "../../src/params";
import { buildSalesDailyTable, HistoryEntry } from "../../src/stats";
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
  const hqMode = getUpperParam(url, "hqMode", "ALL");

  if (!itemId) {
    return csvResponse([["date", "median_ppu", "avg_ppu_wtd", "min_ppu", "max_ppu", "units_sold", "sales_count"]]);
  }

  const uniUrl = historyUrl(scope, itemId, days, "entries.pricePerUnit,entries.quantity,entries.timestamp,entries.hq");
  const data = await fetchJson<UniHistory>(uniUrl, 180);
  const entriesRaw = Array.isArray(data?.entries) ? data.entries : [];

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

  const table = buildSalesDailyTable(entries);
  return csvResponse(table);
};