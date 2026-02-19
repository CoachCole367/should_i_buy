import { fetchJson } from "../../src/universalis";

const UNI_BASE = "https://universalis.app/api/v2";

type UniWorld = {
  id?: number;
  name?: string;
};

type UniDataCenter = {
  name?: string;
  region?: string;
  worlds?: number[];
};

type ScopeOption = {
  value: string;
  label: string;
  region?: string;
  dataCenter?: string;
};

type ScopesPayload = {
  ok: boolean;
  defaultScope: string;
  regions: ScopeOption[];
  dataCenters: ScopeOption[];
  worlds: ScopeOption[];
};

function sortText(a: string, b: string): number {
  return a.localeCompare(b, "en", { sensitivity: "base", numeric: true });
}

function jsonResponse(payload: ScopesPayload, ttlSeconds = 1800): Response {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": `public, max-age=${ttlSeconds}`,
      "access-control-allow-origin": "*",
    },
  });
}

function fallbackPayload(): ScopesPayload {
  return {
    ok: true,
    defaultScope: "North-America",
    regions: [
      { value: "North-America", label: "North-America" },
      { value: "Europe", label: "Europe" },
      { value: "Japan", label: "Japan" },
      { value: "Oceania", label: "Oceania" },
    ],
    dataCenters: [
      { value: "Aether", label: "Aether (North-America)", region: "North-America" },
      { value: "Primal", label: "Primal (North-America)", region: "North-America" },
      { value: "Crystal", label: "Crystal (North-America)", region: "North-America" },
      { value: "Dynamis", label: "Dynamis (North-America)", region: "North-America" },
      { value: "Chaos", label: "Chaos (Europe)", region: "Europe" },
      { value: "Light", label: "Light (Europe)", region: "Europe" },
      { value: "Elemental", label: "Elemental (Japan)", region: "Japan" },
      { value: "Gaia", label: "Gaia (Japan)", region: "Japan" },
      { value: "Mana", label: "Mana (Japan)", region: "Japan" },
      { value: "Meteor", label: "Meteor (Japan)", region: "Japan" },
      { value: "Materia", label: "Materia (Oceania)", region: "Oceania" },
    ],
    worlds: [],
  };
}

export const onRequest: PagesFunction = async () => {
  const [worldsRaw, dcsRaw] = await Promise.all([
    fetchJson<UniWorld[]>(`${UNI_BASE}/worlds`, 3600),
    fetchJson<UniDataCenter[]>(`${UNI_BASE}/data-centers`, 3600),
  ]);

  if (!Array.isArray(worldsRaw) || !Array.isArray(dcsRaw)) {
    return jsonResponse(fallbackPayload(), 600);
  }

  const worldById = new Map<number, string>();
  for (const w of worldsRaw) {
    if (typeof w?.id !== "number" || typeof w?.name !== "string") continue;
    const name = w.name.trim();
    if (!name) continue;
    worldById.set(w.id, name);
  }

  const dcs = dcsRaw
    .filter((dc) => typeof dc?.name === "string" && typeof dc?.region === "string")
    .map((dc) => ({
      name: (dc.name as string).trim(),
      region: (dc.region as string).trim(),
      worlds: Array.isArray(dc.worlds) ? dc.worlds.filter((id) => typeof id === "number") : [],
    }))
    .filter((dc) => dc.name.length && dc.region.length);

  if (!dcs.length) {
    return jsonResponse(fallbackPayload(), 600);
  }

  const regions = Array.from(new Set(dcs.map((dc) => dc.region)))
    .sort(sortText)
    .map((region) => ({ value: region, label: region }));

  const dataCenters = dcs
    .slice()
    .sort((a, b) => {
      const regionCmp = sortText(a.region, b.region);
      return regionCmp !== 0 ? regionCmp : sortText(a.name, b.name);
    })
    .map((dc) => ({
      value: dc.name,
      label: `${dc.name} (${dc.region})`,
      region: dc.region,
    }));

  const worlds: ScopeOption[] = [];
  for (const dc of dcs) {
    for (const worldId of dc.worlds) {
      const worldName = worldById.get(worldId);
      if (!worldName) continue;
      worlds.push({
        value: worldName,
        label: `${worldName} (${dc.name} / ${dc.region})`,
        region: dc.region,
        dataCenter: dc.name,
      });
    }
  }

  worlds.sort((a, b) => {
    const regionCmp = sortText(a.region || "", b.region || "");
    if (regionCmp !== 0) return regionCmp;
    const dcCmp = sortText(a.dataCenter || "", b.dataCenter || "");
    if (dcCmp !== 0) return dcCmp;
    return sortText(a.value, b.value);
  });

  return jsonResponse({
    ok: true,
    defaultScope: "North-America",
    regions,
    dataCenters,
    worlds,
  });
};
