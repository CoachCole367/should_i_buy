import { csvResponse } from "../../src/csv";
import { getBoolParam, getParam } from "../../src/params";
import { currentUrl, fetchJson, normalizeScope } from "../../src/universalis";

type UniCurrent = {
  listings?: Array<{ pricePerUnit?: number }>;
};

export const onRequest: PagesFunction = async (context) => {
  const url = new URL(context.request.url);

  const scope = normalizeScope(getParam(url, "scope"));
  const itemId = String(getParam(url, "itemId") ?? "").trim();
  const hq = getBoolParam(url, "hq", false);

  if (!itemId) return csvResponse([[""]]);

  const uniUrl = currentUrl(scope, itemId, hq, "listings.pricePerUnit");
  const obj = await fetchJson<UniCurrent>(uniUrl, 180);

  const price = obj?.listings?.[0]?.pricePerUnit ?? "";
  return csvResponse([[price]]);
};