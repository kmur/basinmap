// 2027-01-01: what the pages of lakes share (lakepage.ts, lakelist.ts, riverask.ts, lakes.ts): the registry, a lake by its name or
// number, and the picture of a lake. Data: data-pipeline/lake_registry.json and lake_life.py. Unit-tested in tests/lakepage.test.mts.
import { bareLake } from "./lakenames.ts";
import { decodeShape, type Ring } from "./minimap.ts";

export interface LakeFact { what: string; value: number | string; unit: string; kind: "measured" | "published" | "modeled"; source: string; note?: string }
export interface Lake {
  id: string; name: string; names: string[]; hylak: number[]; countries: string[]; intro: string; facts: LakeFact[]; type?: string; system?: string;
  inflows?: string[]; inflowsNote?: string; outflow?: string; inflowSource?: string; outflowSource?: string; catchment: "basins" | "crater"; catchmentNote?: string; outflowNote?: string; seasonNote?: string; reverses?: boolean; hollow?: boolean; missing?: string;
  notes?: { t: string; s: string }[]; list?: string; listSource?: string; listAbout?: string; shoalSource?: string; towns?: [string, number, number][]; box: number[]; drawn: number; basins: [number, string][];
  outline: string; counts: { endemic: number; species: number; more: number };
}
export interface LakePages { sources: Record<string, { n: string; u: string; s?: string }>; lakes: Lake[] }

/** A lake by its number, or by any of its names with or without the word lake. */
export function findLake(doc: LakePages | null, asked: string): Lake | null {
  const q = asked.trim(), want = bareLake(q);
  return doc?.lakes?.find((l) => l.id === q.toLowerCase()) || (want ? doc?.lakes?.find((l) => [l.name, ...l.names].some((n) => bareLake(n) === want)) : null) || null;
}

/** The lake a map tile stands for. The tiles carry no HydroLAKES number, so the place clicked, the area (rounded to two
 * digits in the tiles, rivers_trial.py) and the name, where there is one, decide. */
export function lakeOfTile(doc: LakePages | null, p: Record<string, any>, at: [number, number]): Lake | null {
  const named = bareLake(String(p.Lake_name || "")), [lon, lat] = at;
  return doc?.lakes?.find((l) => Math.abs(Number(p.Lake_area) - Number(l.drawn.toPrecision(2))) <= l.drawn * 0.005 && lon >= l.box[0] - 0.02 && lon <= l.box[2] + 0.02 && lat >= l.box[1] - 0.02 && lat <= l.box[3] + 0.02
    && (!named || [l.name, ...l.names].some((n) => bareLake(n) === named))) || null;
}

export const lakeUrl = (l: { id: string }, species = "") => `/lake?id=${l.id}${species ? `&species=${encodeURIComponent(species)}` : ""}`;

/** Longitude and latitude on a flat picture of a lake: `w` units wide for the longer side, `pad` left free all round. */
export interface View { w: number; h: number; x: (lon: number) => number; y: (lat: number) => number; kmPerUnit: number }
export function viewOf(box: number[], long = 1000, pad = 40): View {
  const c = Math.cos((((box[1] + box[3]) / 2) * Math.PI) / 180), dx = (box[2] - box[0]) * c, dy = box[3] - box[1], k = (long - 2 * pad) / Math.max(dx, dy);
  return { w: Math.round(dx * k + 2 * pad), h: Math.round(dy * k + 2 * pad), x: (lon) => pad + (lon - box[0]) * c * k, y: (lat) => pad + (box[3] - lat) * k, kmPerUnit: 111.2 / k };
}
const r1 = (n: number) => Math.round(n * 10) / 10;
export const pathOf = (rings: Ring[], v: View, closed = true) => rings.map((r) => `M${r.map(([lon, lat]) => `${r1(v.x(lon))} ${r1(v.y(lat))}`).join("L")}${closed ? "Z" : ""}`).join("");

/** A round length for the scale bar, about a fifth of the picture. */
export function scaleKm(v: View): number {
  const want = (v.kmPerUnit * Math.max(v.w, v.h)) / 5;
  return [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200].filter((k) => k <= want).pop() || 0.1;
}

/** The outline alone, for a list of lakes. */
export function lakeThumb(l: Lake): string {
  const v = viewOf(l.box, 120, 8);
  return `<svg class="lk-thumb" viewBox="0 0 ${v.w} ${v.h}" aria-hidden="true"><path fill-rule="evenodd" d="${pathOf(decodeShape(l.outline), v)}"/></svg>`;
}
