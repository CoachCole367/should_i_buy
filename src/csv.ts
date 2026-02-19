function csvEscape(val: unknown): string {
  if (val === null || val === undefined) return "";
  const s = String(val);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, `""`)}"`;
  return s;
}

export function toCsv(rows: unknown[][]): string {
  return rows.map((r) => r.map(csvEscape).join(",")).join("\n");
}

export function csvResponse(rows: unknown[][], ttlSeconds = 180): Response {
  const body = toCsv(rows);
  return new Response(body, {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "cache-control": `public, max-age=${ttlSeconds}`,
      "access-control-allow-origin": "*",
    },
  });
}
