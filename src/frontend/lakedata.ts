// 2027-01-01: what the pages of lakes share (lakepage.ts, lakelist.ts, riverask.ts, lakes.ts): the registry, a lake by its name or
// number, and the picture of a lake. Data: data-pipeline/lake_registry.json and lake_life.py. Unit-tested in tests/lakepage.test.mts.
import { bareLake } from "./lakenames.ts";
import { decodeShape, type Ring } from "./minimap.ts";

export interface LakeFact { what: string; value: number | string; unit: string; kind: "measured" | "published" | "modeled"; source: string; note?: string }
export interface Claim { kind: "records" | "documented" | "inferred" | "unverified"; t: string; s: string }
/** The dam that made a lake. Its dates stay apart: a river is closed, a lake fills and a dam opens in different years. */
export interface Dam {
  id: string; name: string; grand?: number; gdw?: number; at: [number, number]; river: string; height?: number; heightSource?: string; purpose?: string; purposeSource?: string;
  periods: { before: number; after: number; why: string; /** why the two times were sampled too differently to compare */ unlike?: string }; dates: { when: string; what: string; s: string }[]; passage?: string; passageSource?: string; claims: Claim[];
}
/** What kind of lake, as far as a source says: several values may hold at once. `s` is the source, `n` a note. */
export type Kinds = Partial<Record<"origin" | "formed" | "water" | "flow" | "time", { v: string[]; s: string; n?: string }>>;
export interface LakeGroup { id: string; name: string; slug: string; names: string[]; members: string[]; note: string; s?: string }
/** A lake in lake-pages.json: what a list, a filter and a click on the map need. The rest is `about` in the lake's own file. */
export interface LakeCard {
  id: string; name: string; names: string[]; type?: string; countries: string[]; region: string[]; catchment: "basins" | "crater"; class: Partial<Record<keyof Kinds, string[]>>; facts: LakeFact[];
  box: number[]; drawn: number; basins: [number, string][]; thumb: string; counts: { species: number; endemic: number; more: number; threatened: number; data: "good" | "partial" | "few" };
}
export interface Lake {
  id: string; name: string; names: string[]; hylak: number[]; drawn?: string; countries: string[]; intro: string; facts: LakeFact[]; type?: string; class: Kinds; dam?: Dam; beyond?: { name: string; common: string; gbif: number; col?: string; t: string; s: string }[]; listFull?: boolean;
  inflows?: string[]; inflowsNote?: string; outflow?: string; inflowSource?: string; outflowSource?: string; catchment: "basins" | "crater"; catchmentNote?: string; outflowNote?: string; seasonNote?: string; reverses?: boolean; hollow?: boolean; missing?: string;
  notes?: { t: string; s: string }[]; list?: string; listSource?: string; listAbout?: string; others?: { what: string; source: string; about?: string }[]; same?: { list: string; record: string; t: string }[]; shoalSource?: string; towns?: [string, number, number][]; box: number[];
}
export type Sources = Record<string, { n: string; u: string; s?: string }>;
export interface LakeList { groups: LakeGroup[]; lakes: LakeCard[] }
export interface LakePages extends LakeList { sources: Sources } // with the sources of the lake being shown

/** The whole lake: its line in the list and what its own file says about it. */
export const wholeLake = (card: LakeCard, doc: { about: { lake: any } }): Lake => ({ ...doc.about.lake, box: card.box });

/** A lake by its number, or by any of its names with or without the word lake. */
export function findLake(doc: LakeList | null, asked: string): LakeCard | null {
  const q = asked.trim(), want = bareLake(q);
  return doc?.lakes?.find((l) => l.id === q.toLowerCase()) || (want ? doc?.lakes?.find((l) => [l.name, ...l.names].some((n) => bareLake(n) === want)) : null) || null;
}

/** The lake a map tile stands for. The tiles carry no HydroLAKES number, so the place clicked, the area (rounded to two
 * digits in the tiles, rivers_trial.py) and the name, where there is one, decide. */
export function lakeOfTile(doc: LakeList | null, p: Record<string, any>, at: [number, number]): LakeCard | null {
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
export function lakeThumb(l: LakeCard): string {
  const v = viewOf(l.box, 120, 8);
  return `<svg class="lk-thumb" viewBox="0 0 ${v.w} ${v.h}" aria-hidden="true"><path fill-rule="evenodd" d="${pathOf(decodeShape(l.thumb), v)}"/></svg>`;
}
