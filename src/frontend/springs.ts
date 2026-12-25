// 2026-12-15: thermal springs, a shared reference layer (releases/springs/springs.json, data-pipeline/springs.py).
// Two sources kept apart and credited apart: the NOAA 1980 Thermal Springs List for the United States (via
// PANGAEA, CC BY 4.0) and OpenStreetMap hot springs (ODbL). Pure functions, unit-tested in tests/springs.test.mts.
// Labels stay factual: a listed or mapped spring and its stated temperature, never a claim about fish.

export type SpringRow = [number, number, string, string, number | null, string, (UsgsExtra & StateExtra)?];
/** 2026-12-15: USGS rows carry how the temperature was measured: coldest calendar month's mean, count, years. */
export interface UsgsExtra { cold?: number | null; cold_month?: number | null; n?: number; from?: number | null; to?: number | null; how?: string }
/** 2026-12-16: state lists: Florida's county and flow magnitude class, Texas's USGS site number. */
export interface StateExtra { county?: string | null; magnitude?: string | null; site?: string | null; org?: string | null; t?: WqpTemp }
/** 2026-12-17: a listed spring's temperature from the nearest Water Quality Portal station (within 300 m). */
export interface WqpTemp { cold?: number | null; cold_month?: number | null; n?: number; from?: number | null; to?: number | null; org?: string | null; station?: string; id?: string; m?: number }
/** Florida's spring magnitude classes (flow), as data-pipeline/springs.py FL_MAGNITUDE. */
const FL_MAGNITUDE: Record<string, string> = { "1": "over 2.8 m³/s", "2": "0.28–2.8 m³/s", "3": "28–280 L/s", "4": "6.3–28 L/s",
  "5": "0.63–6.3 L/s", "6": "63–630 mL/s", "7": "8–63 mL/s", "8": "under 8 mL/s" };

export interface SpringsDoc {
  schema: string;
  sources: Record<string, { title: string; url: string; licence: string; note?: string; retrieved?: string; count?: number }>;
  springs: SpringRow[];
  basins: Record<string, Record<string, number[]>>;
}

export const SPRINGS_SCHEMA = "basinmap-springs/1";
export const SPRING_NEAR_KM = 5;
export const SPRINGS_ATTRIBUTION = "Springs: NOAA 1980 list via PANGAEA (CC BY 4.0); USGS (public domain); Florida Geological Survey; USGS and Texas Water Development Board; Water Quality Portal; © OpenStreetMap contributors (ODbL)";

export function validSprings(d: any): SpringsDoc | null {
  return d && d.schema === SPRINGS_SCHEMA && Array.isArray(d.springs) && d.sources && typeof d.sources === "object" ? d as SpringsDoc : null;
}

const SMALL = new Set(["of", "the", "at", "on", "in", "and", "de", "del", "la", "las", "los", "el"]);

/** 2026-12-25: the name as written on the map: "RAINBOW NUMBER 4 SPRING NEAR DUNNELLON, FL." -> "Rainbow Number 4 Spring".
 *  The popup keeps the source's own words. */
export function springLabel(name: string): string {
  const s = String(name || "").trim().replace(/\s+(?:near|nr|at|abv|above|blw|below)\.?\s+[^,]+,?\s*[A-Z]{2}\.?$/i, "").replace(/,\s*[A-Z]{2}\.?$/, "").replace(/\.$/, "") || String(name || "");
  if (s !== s.toUpperCase() || !/[A-Z]{3}/.test(s)) return s;
  return s.toLowerCase().split(" ").map((w, i) => (i && SMALL.has(w) ? w : w.replace(/^[(]?[a-z]/, (c) => c.toUpperCase()))).join(" ");
}

/** Which label goes first where there is no room for all: a large flow, then a measured or stated temperature; lower is sooner. */
export function springRank(r: SpringRow): number {
  const m = Number(r[6]?.magnitude) || 9;
  return m + (typeof r[4] === "number" ? 0 : 5) + (r[3] ? 0 : 20);
}

/** GeoJSON points for the map: src, name, label (short), rank (lower: label first), t (°C or -999 when not given), i (row index). */
export function springsGeojson(doc: SpringsDoc): any {
  // one spring from two lists (or two gauges on it) is named once: the best-ranked of a name within about 2 km
  const named = new Map<string, SpringRow[]>();
  const written = new Set<SpringRow>();
  for (const r of [...doc.springs].sort((a, b) => springRank(a) - springRank(b))) {
    const l = springLabel(r[3]);
    const same = named.get(l) || [];
    if (same.some((o) => Math.abs(o[0] - r[0]) < 0.02 && Math.abs(o[1] - r[1]) < 0.02)) continue;
    named.set(l, [...same, r]);
    written.add(r);
  }
  return {
    type: "FeatureCollection",
    features: doc.springs.map((r, i) => ({
      type: "Feature", id: i,
      geometry: { type: "Point", coordinates: [r[0], r[1]] },
      properties: { src: r[2], name: r[3], label: written.has(r) ? springLabel(r[3]) : "", rank: springRank(r), t: typeof r[4] === "number" ? r[4] : -999, i },
    })),
  };
}

export function sourceLabel(src: string): string {
  return src === "noaa" ? "NOAA thermal springs list (1980)" : src === "osm" ? "OpenStreetMap"
    : src === "usgs" ? "USGS water data, measured" : src === "fl" ? "Florida Geological Survey springs list"
    : src === "tx" ? "Springs of Texas (USGS and Texas Water Development Board)"
    : src === "wqp" ? "Water Quality Portal, measured" : src;
}

function fmtT(t: number | null | undefined): string {
  return typeof t === "number" && t > -100 ? `${Math.round(t)} °C` : "";
}

/** Popup text for one spring. */
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** 2026-12-15: "median 21.9 °C over 3,640 daily means, 2016–2026; coldest month January, 20.6 °C". */
export function usgsTempText(row: SpringRow, measured?: UsgsExtra): string {
  const x: UsgsExtra = measured || row[6] || {};
  const t = typeof row[4] === "number" ? `${(row[4] as number).toFixed(1)} °C` : "";
  if (!t) return "no temperature given";
  const n = typeof x.n === "number" ? x.n.toLocaleString("en-US") : "";
  const what = x.how === "daily" ? `${n} daily means` : `${n} field ${x.n === 1 ? "measurement" : "measurements"}`;
  const years = x.from && x.to ? (x.from === x.to ? `, ${x.from}` : `, ${x.from}–${x.to}`) : "";
  const cold = typeof x.cold === "number" && x.cold_month ? `; coldest month ${MONTHS[x.cold_month - 1] || ""}, ${x.cold.toFixed(1)} °C` : "";
  return `median ${t} over ${what}${years}${cold}`;
}

export function springPopupHtml(row: SpringRow, esc: (s: string) => string): string {
  const t = fmtT(row[4]);
  const x = row[6] || {};
  // 2026-12-17: Water Quality Portal stations, and listed springs that took a station's temperature, name the agency
  const wqpT = x.t && typeof row[4] === "number" ? x.t : null;
  const temp = row[2] === "usgs" || row[2] === "wqp" ? usgsTempText(row)
    : wqpT ? usgsTempText(row, { ...wqpT, how: "samples" })
    : t ? (row[2] === "noaa" ? `${t}, as listed in 1980` : `${t}, as mapped`) : "no temperature given";
  const org = row[2] === "wqp" ? x.org : wqpT ? wqpT.org : null;
  const by = row[2] === "wqp" ? (org ? `Measured by ${org}` : "")
    : wqpT ? `Temperature measured by ${wqpT.org || "an agency"} at ${wqpT.station || "a station"}${typeof wqpT.m === "number" ? `, ${wqpT.m} m away` : ""} (Water Quality Portal)` : "";
  const usgsSite = row[2] === "usgs" && /^usgs:USGS-\d+$/.test(row[5]) ? row[5].slice(5)
    : row[2] === "tx" && typeof x.site === "string" && /^\d{8,15}$/.test(x.site) ? `USGS-${x.site}` : ""; // 2026-12-16
  const link = row[2] === "osm" && /^osm:(node|way|relation)\/\d+$/.test(row[5])
    ? ` · <a href="https://www.openstreetmap.org/${esc(row[5].slice(4))}" target="_blank" rel="noopener noreferrer">OSM</a>`
    : usgsSite ? ` · <a href="https://waterdata.usgs.gov/monitoring-location/${esc(usgsSite)}/" target="_blank" rel="noopener noreferrer">USGS site</a>` : "";
  // 2026-12-16: Florida's list gives the county and a flow class instead of a temperature
  const flow = row[2] === "fl" && x.magnitude && FL_MAGNITUDE[x.magnitude] ? `magnitude ${x.magnitude} spring (flow ${FL_MAGNITUDE[x.magnitude]})` : "";
  const place = row[2] === "fl" && x.county ? `${x.county} County` : "";
  const facts = [flow, place].filter(Boolean).join(", ");
  const wqpId = row[2] === "wqp" ? row[5].slice(4) : wqpT && typeof wqpT.id === "string" ? wqpT.id : "";
  const wqpLink = /^[A-Za-z0-9_.]+-[A-Za-z0-9_.\-]+$/.test(wqpId)
    ? ` · <a href="https://www.waterqualitydata.us/provider/STORET/${esc(wqpId.split("-")[0])}/${esc(wqpId)}/" target="_blank" rel="noopener noreferrer">WQP station</a>` : "";
  return `<strong>${esc(row[3])}</strong><br><span class="muted-note">${esc(temp)}${facts ? `<br>${esc(facts)}` : ""}${by ? `<br>${esc(by)}` : ""}<br>${esc(sourceLabel(row[2]))}${link}${wqpLink}</span>`;
}

/** The springs listed in one basin: count, warmest stated temperature and that spring. */
export function basinSprings(doc: SpringsDoc, levelKey: string, hybasId: string): { count: number; warmest: SpringRow | null } {
  const lv = String(levelKey || "").padStart(2, "0");
  const ids = (doc.basins && doc.basins[lv] && doc.basins[lv][String(hybasId)]) || [];
  let warmest: SpringRow | null = null;
  for (const i of ids) {
    const r = doc.springs[i];
    if (r && typeof r[4] === "number" && (!warmest || (r[4] as number) > (warmest[4] as number))) warmest = r;
  }
  return { count: ids.length, warmest };
}

/** "Springs: 3 listed, measured or mapped in this basin (warmest listed: Indian Hot Springs, 47 °C)"; "" when none. */
export function basinSpringsLine(s: { count: number; warmest: SpringRow | null }, esc: (s: string) => string): string {
  if (!s.count) return "";
  const w = s.warmest ? ` (warmest listed: ${esc(s.warmest[3])}, ${esc(fmtT(s.warmest[4]))})` : "";
  return `<strong>Springs:</strong> ${s.count} listed, measured or mapped in this basin${w}`; // 2026-12-16: cold ones too
}

export function distanceKm(lon1: number, lat1: number, lon2: number, lat2: number): number {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad, dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Nearest spring within maxKm of a point, or null. */
export function nearestSpring(doc: SpringsDoc, lon: number, lat: number, maxKm = SPRING_NEAR_KM): { row: SpringRow; km: number } | null {
  let best: { row: SpringRow; km: number } | null = null;
  const dLat = maxKm / 111;
  for (const r of doc.springs) {
    if (Math.abs(r[1] - lat) > dLat) continue;
    const km = distanceKm(lon, lat, r[0], r[1]);
    if (km <= maxKm && (!best || km < best.km)) best = { row: r, km };
  }
  return best;
}

/** Record note: "Nearest listed spring: X, 2.3 km (47 °C, NOAA ...)"; "" when none within reach. */
export function nearSpringNote(hit: { row: SpringRow; km: number } | null, esc: (s: string) => string): string {
  if (!hit) return "";
  const t = fmtT(hit.row[4]);
  const km = hit.km < 1 ? "under 1 km" : `${hit.km.toFixed(1)} km`;
  return `<strong>Nearest listed spring:</strong> ${esc(hit.row[3])}, ${esc(km)} away${t ? ` (${esc(t)})` : ""}, from ${esc(sourceLabel(hit.row[2]))}.`;
}
