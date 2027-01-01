// 2026-12-28: the map of a browser that cannot start the full one (no WebGL): the light terrain with borders and names, and
// on it the river basins with records of what is chosen, each a link to its river page. It was an empty blue box. A still
// picture like the small maps (minimap.ts), which it is made with. The sums are unit-tested in tests/simplemap.test.mts.
import { frameOf, landWhenBare, pathOf, placeShapes, shapesById, tileLayers, westOf, type Frame, type Ring, type Shore } from "./minimap.ts";

export const MOST_OUTLINES = 80; // more basins than this are dots at their centres
const MAX_ZOOM = 7;

export interface BasinRecords { id: string; records: number }
export interface SimpleView { box: number[] | null; places: string[]; basins: BasinRecords[]; width: number; height: number; centre: (id: string) => [number, number] | null; name: (id: string) => string; shores?: (Shore & { lake: string; name: string })[] }

const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as any)[c]);

/** Records in each basin, of these species together, from a map's species_basins.json; the most records first. */
export function basinsWith(doc: any, keys: string[]): BasinRecords[] {
  const sum = new Map<string, number>();
  for (const k of keys) for (const r of (doc?.species?.[k] || []) as any[][]) sum.set(String(r[0]), (sum.get(String(r[0])) || 0) + (Number(r[2]) || 0));
  return [...sum].map(([id, records]) => ({ id, records })).sort((a, b) => b.records - a.records);
}

const inRings = ([x, y]: [number, number], rings: Ring[]): boolean => rings.reduce((inside, r) => {
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) inside = !inside;
  return inside;
}, false);

/** The basins that belong to these places: most of a basin's records were made in the country (species_basins.json says so for
 *  each), or its middle lies in the country, state or province. Its number of records stays that of the whole basin. */
export async function basinsIn(basins: BasinRecords[], doc: any, codes: string[], centre: (id: string) => [number, number] | null, shapesOf: (codes: string[]) => Promise<Ring[][]> = placeShapes): Promise<BasinRecords[]> {
  const shapes = await shapesOf(codes), country = new Set(codes);
  return basins.filter((b) => {
    if (country.has(String(doc?.basin_info?.[b.id]?.[1] || ""))) return true;
    const at = centre(b.id);
    return Boolean(at && shapes.some((rings) => inRings(at, rings)));
  });
}

/** [west, south, east, north] as a ring. */
export function boxRing(box: number[] | null): Ring {
  const [w, s, e, n] = box && box.length === 4 && box.every(Number.isFinite) ? box : [-170, -55, 178, 72];
  return [[w, s], [e, s], [e, n], [w, n]];
}

/** The frame, as small as its zoom step allows: the picture is then drawn larger, instead of the world small in the middle. */
export function closeFrame(rings: Ring[], width: number, height: number): Frame {
  const at = (s: number) => frameOf(rings, westOf(rings), MAX_ZOOM, Math.round(width * s), Math.round(height * s));
  let f = at(1);
  for (let s = 0.95; s >= 0.5; s -= 0.05) { const g = at(s); if (g.z !== f.z) break; f = g; }
  return f;
}

const title = (b: BasinRecords, name: string) => `${name || "River basin"}: ${b.records.toLocaleString("en-US")} record${b.records === 1 ? "" : "s"}. Open its river page.`;

/** The basins on the picture: outlines, or dots where there are many. */
export function basinsSvg(v: SimpleView, shapes: Map<string, Ring[]>, f: Frame): string {
  const link = (b: BasinRecords, inner: string) => `<a href="/river?basin=${esc(b.id)}" aria-label="${esc(title(b, v.name(b.id)))}"><title>${esc(title(b, v.name(b.id)))}</title>${inner}</a>`;
  const few = v.basins.length <= MOST_OUTLINES;
  return v.basins.map((b) => {
    const d = few && shapes.has(b.id) ? pathOf(shapes.get(b.id)!, f) : "";
    if (d) return link(b, `<path class="sm-basin" d="${d}" />`);
    const at = v.centre(b.id);
    if (!at) return "";
    const p = pathOf([[at, at, at]], f).match(/-?[\d.]+/g);
    return p ? link(b, `<circle class="sm-dot" cx="${p[0]}" cy="${p[1]}" r="${(few ? 6 : 2.2 + Math.min(4, Math.log10(1 + b.records))).toFixed(1)}" />`) : "";
  }).join("");
}

/** Fishes that live only in a lake: its shore, or the lake, each a link to its page. */
export function shoresSvg(v: SimpleView, f: Frame): string {
  return (v.shores || []).map((s) => { const d = pathOf(s.rings, f); return d ? `<a href="/lake?id=${esc(s.lake)}" aria-label="${esc(s.name)}. Open its page."><title>${esc(s.name)}</title><path class="mini-${s.kind}" d="${s.kind === "shore" ? d.replace(/Z/g, "") : d}" /></a>` : ""; }).join("");
}

/** Draws the map into its box. `still`: whether it is still wanted once the outlines are here. */
export async function drawSimpleMap(container: HTMLElement, v: SimpleView, still: () => boolean): Promise<void> {
  const [places, shapes] = await Promise.all([placeShapes(v.places), v.basins.length <= MOST_OUTLINES ? shapesById(v.basins.map((b) => b.id)) : new Map<string, Ring[]>()]);
  if (!still()) return;
  const rings = [boxRing(v.box)];
  const f = closeFrame(rings, v.width, v.height);
  container.innerHTML = `<svg class="simple-map" viewBox="0 0 ${f.w} ${f.h}" preserveAspectRatio="xMidYMid slice" role="group" aria-label="Simplified map of the river basins with records">
      <g class="mini-land"></g>${tileLayers(f).join("")}<g class="mini-names"></g>
      <g class="sm-place" fill-rule="evenodd">${places.map((r) => `<path d="${pathOf(r, f)}" />`).join("")}</g>
      <g class="sm-basins" fill-rule="evenodd">${basinsSvg(v, shapes, f)}</g><g fill-rule="evenodd">${shoresSvg(v, f)}</g></svg>`;
  landWhenBare(container, f);
}
