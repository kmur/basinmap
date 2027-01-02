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

/** 2027-01-02: what the Watershed Boundary Dataset writes for the area of a HUC-8 ("CN,MI,NY,OH,PA"): US states by their postal code, and two codes
 *  of its own for the neighbors, CN for Canada and MX for Mexico. They are put into words here, where its files are read, and only here: everywhere
 *  else on the site CN is China (ISO 3166). "MI, NY, OH, PA and Canada". */
const USGS_NEIGHBORS: Record<string, string> = { CN: "Canada", MX: "Mexico" };
export function areaWords(states: string): string {
  const codes = [...new Set(String(states || "").split(/[,\s]+/).filter(Boolean))];
  const us = codes.filter((c) => !USGS_NEIGHBORS[c]).join(", "), others = codes.filter((c) => USGS_NEIGHBORS[c]).map((c) => USGS_NEIGHBORS[c]).join(" and ");
  return [us, others].filter(Boolean).join(" and ");
}

/** "US watershed (USGS HUC-8 12010003) · TX". One called after a lake or reservoir is the land around it, which the reader is told: the lake is another thing. */
export function unitDetail(h: { code: string; name: string; states: string }): string {
  const lake = /\b(Lake|Lakes|Reservoir)\b/.test(h.name) ? /-Frontal /.test(h.name) ? "streams to the shore of the lake" : "the land that drains there, not the lake itself" : "";
  return [`US watershed (USGS HUC-8 ${h.code})`, areaWords(h.states), lake].filter(Boolean).join(" · ");
}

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
  const states = areaWords(entries.map((e) => e.states).join(","));
  const title = `${entries.map((e) => `${e.code} ${e.name}${e.states ? ` (${areaWords(e.states)})` : ""}: about ${e.pct}% of this basin`).join("; ")}. ${HUC_NOTE}`;
  const nas = nasLinks(entries.map((e) => e.states).join(","));
  const nasHtml = nas.length ? ` · USGS NAS introduced species: ${nas.map((n) => `<a href="${esc(n.url)}" target="_blank" rel="noopener noreferrer" title="NAS list of HUC-8 drainages in ${esc(n.state)}: pick ${esc(entries[0].code)} there">${esc(n.state)}</a>`).join(", ")}` : "";
  return `<span class="huc8-line" title="${esc(title)}">USGS HUC-8: ${esc(hucText(entries))}${states ? ` <span class="muted">· ${esc(states)}</span>` : ""}</span><span class="muted">${nasHtml}</span>`;
}

/** Short cell for tables: "03150105 Upper Coosa" (+n). */
export function hucCell(entries: HucEntry[]): string {
  if (!entries.length) return "";
  const e = entries[0];
  return `${e.code}${e.name ? ` ${e.name}` : ""}${entries.length > 1 ? ` +${entries.length - 1}` : ""}`;
}

// --- 2026-12-13 part 2: search by code or name, and the HydroBASINS basins a HUC-8 overlaps ---------------

export interface HucHit {
  code: string;
  name: string;
  states: string;
  bbox: number[];
}

function norm(s: string): string {
  return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/** HUC-8s matching a code (2 to 8 digits: its start) or name words (each word starts a word of the name); exact and
 * leading matches first. */
export function searchUnits(units: any, query: string, limit = 8): HucHit[] {
  const table = units && units.units ? units.units : {};
  const q = String(query || "").trim();
  const out: [number, HucHit][] = [];
  const digits = q.replace(/[\s-]/g, "");
  const hit = (code: string, u: any): HucHit => ({ code, name: String(u[0] || ""), states: String(u[1] || ""), bbox: Array.isArray(u[2]) ? u[2].map(Number) : [] });
  if (/^\d{2,8}$/.test(digits)) {
    for (const code of Object.keys(table)) if (code.startsWith(digits)) out.push([code === digits ? 0 : 1, hit(code, table[code])]);
  } else {
    const words = norm(q).split(" ").filter((w) => w.length >= 2);
    if (!words.length) return [];
    for (const code of Object.keys(table)) {
      const name = norm(table[code][0]);
      const parts = name.split(" ");
      if (!words.every((w) => parts.some((p) => p.startsWith(w)))) continue;
      out.push([name === words.join(" ") ? 0 : name.startsWith(words.join(" ")) ? 1 : 2, hit(code, table[code])]);
    }
  }
  return out.sort((a, b) => a[0] - b[0] || a[1].name.localeCompare(b[1].name) || (a[1].code < b[1].code ? -1 : 1)).slice(0, limit).map((x) => x[1]);
}

/** HydroBASINS basins overlapping one HUC-8: [hybas_id, share of the basin in it], largest share first. */
export function basinsInUnit(crosswalk: any, code: string): [string, number][] {
  const out: [string, number][] = [];
  const basins = crosswalk && crosswalk.basins ? crosswalk.basins : {};
  for (const hid of Object.keys(basins)) {
    const rows = basins[hid];
    if (!Array.isArray(rows)) continue;
    for (const r of rows) if (Array.isArray(r) && String(r[0]) === code) out.push([hid, Number(r[1]) || 0]);
  }
  return out.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
}

const STATE_CODES = new Set("AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY PR".split(" "));

/** USGS NAS "Query by Drainage (8-digit HUC)" for each US state of a HUC-8 (pick the HUC-8 in its list): the
 * per-state page is the address NAS publishes; a page per HUC-8 was not confirmed. Non-US codes (CN, MX) skipped. */
export function nasLinks(states: string): { state: string; url: string }[] {
  return [...new Set(String(states || "").toUpperCase().split(/[,\s]+/).filter((s) => STATE_CODES.has(s)))]
    .map((s) => ({ state: s, url: `https://nas.er.usgs.gov/queries/huc8.aspx?state=${s}` }));
}
