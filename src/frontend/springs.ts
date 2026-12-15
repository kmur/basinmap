// 2026-12-15: thermal springs, a shared reference layer (releases/springs/springs.json, data-pipeline/springs.py).
// Two sources kept apart and credited apart: the NOAA 1980 Thermal Springs List for the United States (via
// PANGAEA, CC BY 4.0) and OpenStreetMap hot springs (ODbL). Pure functions, unit-tested in tests/springs.test.mts.
// Labels stay factual: a listed or mapped spring and its stated temperature, never a claim about fish.

export type SpringRow = [number, number, string, string, number | null, string];

export interface SpringsDoc {
  schema: string;
  sources: Record<string, { title: string; url: string; licence: string; note?: string; retrieved?: string; count?: number }>;
  springs: SpringRow[];
  basins: Record<string, Record<string, number[]>>;
}

export const SPRINGS_SCHEMA = "basinmap-springs/1";
export const SPRING_NEAR_KM = 5;
export const SPRINGS_ATTRIBUTION = "Thermal springs: NOAA 1980 list via PANGAEA (CC BY 4.0); © OpenStreetMap contributors (ODbL)";

export function validSprings(d: any): SpringsDoc | null {
  return d && d.schema === SPRINGS_SCHEMA && Array.isArray(d.springs) && d.sources && typeof d.sources === "object" ? d as SpringsDoc : null;
}

/** GeoJSON points for the map: src, name, t (°C or -999 when not given), i (row index). */
export function springsGeojson(doc: SpringsDoc): any {
  return {
    type: "FeatureCollection",
    features: doc.springs.map((r, i) => ({
      type: "Feature", id: i,
      geometry: { type: "Point", coordinates: [r[0], r[1]] },
      properties: { src: r[2], name: r[3], t: typeof r[4] === "number" ? r[4] : -999, i },
    })),
  };
}

export function sourceLabel(src: string): string {
  return src === "noaa" ? "NOAA thermal springs list (1980)" : src === "osm" ? "OpenStreetMap" : src;
}

function fmtT(t: number | null | undefined): string {
  return typeof t === "number" && t > -100 ? `${Math.round(t)} °C` : "";
}

/** Popup text for one spring. */
export function springPopupHtml(row: SpringRow, esc: (s: string) => string): string {
  const t = fmtT(row[4]);
  const temp = t ? (row[2] === "noaa" ? `${t}, as listed in 1980` : `${t}, as mapped`) : "no temperature given";
  const link = row[2] === "osm" && /^osm:(node|way|relation)\/\d+$/.test(row[5])
    ? ` · <a href="https://www.openstreetmap.org/${esc(row[5].slice(4))}" target="_blank" rel="noopener noreferrer">OSM</a>` : "";
  return `<strong>${esc(row[3])}</strong><br><span class="muted-note">${esc(temp)}<br>${esc(sourceLabel(row[2]))}${link}</span>`;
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

/** "Thermal springs: 3 listed (warmest: Indian Hot Springs, 47 °C)"; "" when none. */
export function basinSpringsLine(s: { count: number; warmest: SpringRow | null }, esc: (s: string) => string): string {
  if (!s.count) return "";
  const w = s.warmest ? ` (warmest listed: ${esc(s.warmest[3])}, ${esc(fmtT(s.warmest[4]))})` : "";
  return `<strong>Thermal springs:</strong> ${s.count} listed or mapped in this basin${w}`;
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

/** Record note: "Nearest listed thermal spring: X, 2.3 km (47 °C, NOAA ...)"; "" when none within reach. */
export function nearSpringNote(hit: { row: SpringRow; km: number } | null, esc: (s: string) => string): string {
  if (!hit) return "";
  const t = fmtT(hit.row[4]);
  const km = hit.km < 1 ? "under 1 km" : `${hit.km.toFixed(1)} km`;
  return `<strong>Nearest listed thermal spring:</strong> ${esc(hit.row[3])}, ${esc(km)} away${t ? ` (${esc(t)})` : ""}, from ${esc(sourceLabel(hit.row[2]))}.`;
}
