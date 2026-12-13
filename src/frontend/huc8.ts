// 2026-12-13: USGS HUC-8 watersheds as a cross-reference on US basins. The files come from the "Build HUC-8
// cross-reference" workflow (data-pipeline/huc.py): releases/huc8/units.json (code -> [name, states, bbox,
// km²]) and releases/huc8/lNN.json (HYBAS_ID -> [[huc8, percent of the basin], ...], largest first). Counts and
// climate stay on HydroBASINS basins: a HUC-8 is only named, never counted. Pure helpers, unit-tested in
// tests/huc8.test.mts.

export interface HucEntry {
  code: string;
  name: string;
  states: string;
  pct: number; // share of the HydroBASINS basin in this HUC-8 (estimate, whole percent)
}

export const HUC_SOURCE = "USGS Watershed Boundary Dataset (WBD), 8-digit hydrologic units (HUC-8), public domain.";
export const HUC_NOTE = "HUC-8s are shown as a cross-reference: species counts and climate are for the HydroBASINS basin. Shares are estimates from sample points.";

/** Could this box touch a US HUC-8? (contiguous US, Alaska with the Aleutians, Puerto Rico and the Virgin Islands.)
 * A quick test so that basins elsewhere never load the files. */
export function mayBeUS(bbox: any): boolean {
  if (!Array.isArray(bbox) || bbox.length !== 4) return false;
  const [w, s, e, n] = bbox.map(Number);
  if (![w, s, e, n].every(Number.isFinite)) return false;
  const boxes = [[-180, 17, -64, 72], [172, 50, 180, 56]]; // the Aleutians reach past 180°
  return boxes.some(([bw, bs, be, bn]) => w <= be && e >= bw && s <= bn && n >= bs);
}

/** The basin's HUC-8s, largest share first; [] when the basin has none (outside the US, or no files). */
export function hucEntries(crosswalk: any, units: any, hybasId: any): HucEntry[] {
  const rows = crosswalk && crosswalk.basins ? crosswalk.basins[String(hybasId)] : null;
  if (!Array.isArray(rows)) return [];
  const table = units && units.units ? units.units : {};
  const out: HucEntry[] = [];
  for (const r of rows) {
    if (!Array.isArray(r) || !/^\d{8}$/.test(String(r[0]))) continue;
    const u = table[String(r[0])] || [];
    out.push({ code: String(r[0]), name: String(u[0] || ""), states: String(u[1] || ""), pct: Math.max(0, Math.round(Number(r[1]) || 0)) });
  }
  return out.sort((a, b) => b.pct - a.pct || (a.code < b.code ? -1 : 1));
}

function one(e: HucEntry, withPct: boolean): string {
  const tail = withPct ? `${e.code}, ${e.pct}%` : e.code;
  return e.name ? `${e.name} (${tail})` : tail;
}

/** "Upper Coosa (03150105, 62%), Etowah (03150104, 30%) +1"; a single HUC-8 covering the basin shows no share. */
export function hucText(entries: HucEntry[], max = 3): string {
  if (!entries.length) return "";
  const withPct = !(entries.length === 1 && entries[0].pct >= 95);
  const shown = entries.slice(0, max).map((e) => one(e, withPct)).join(", ");
  return entries.length > max ? `${shown} +${entries.length - max}` : shown;
}

/** The basin card's line, or "" when there is nothing to show. */
export function hucLineHtml(entries: HucEntry[], esc: (s: any) => string): string {
  if (!entries.length) return "";
  const states = [...new Set(entries.flatMap((e) => e.states.split(/[,\s]+/).filter(Boolean)))].join(", ");
  const title = `${entries.map((e) => `${e.code} ${e.name}${e.states ? ` (${e.states})` : ""}: about ${e.pct}% of this basin`).join("; ")}. ${HUC_NOTE}`;
  return `<span class="huc8-line" title="${esc(title)}">USGS HUC-8: ${esc(hucText(entries))}${states ? ` <span class="muted">· ${esc(states)}</span>` : ""}</span>`;
}

/** Short cell for tables: "03150105 Upper Coosa" (+n). */
export function hucCell(entries: HucEntry[]): string {
  if (!entries.length) return "";
  const e = entries[0];
  return `${e.code}${e.name ? ` ${e.name}` : ""}${entries.length > 1 ? ` +${entries.length - 1}` : ""}`;
}
