// 2026-12-28: the map of a browser that cannot start the full one (no WebGL): the light terrain with borders and names, and
// on it the river basins with records of what is chosen, each a link to its river page. It was an empty blue box. A still
// picture like the small maps (minimap.ts), which it is made with. The sums are unit-tested in tests/simplemap.test.mts.
import { counted } from "./count.ts"; // 2027-01-02
import { frameOf, landWhenBare, pathOf, placeShapes, shapesById, tileLayers, westOf, type Frame, type Ring, type Shore } from "./minimap.ts";

export const MOST_OUTLINES = 80; // more basins than this are dots at their centres
const MAX_ZOOM = 7;

export interface BasinRecords { id: string; records: number }
export interface SimpleView { box: number[] | null; places: string[]; under?: number; basins: BasinRecords[]; width: number; height: number; centre: (id: string) => [number, number] | null; name: (id: string) => string; shores?: (Shore & { lake: string; name: string })[] }

const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as any)[c]);

/** Records in each basin, of these species together, from a map's species_basins.json; the most records first. */
export function basinsWith(doc: any, keys: string[]): BasinRecords[] {
  const sum = new Map<string, number>();
  for (const k of keys) for (const r of (doc?.species?.[k] || []) as any[][]) sum.set(String(r[0]), (sum.get(String(r[0])) || 0) + (Number(r[2]) || 0));
  return [...sum].map(([id, records]) => ({ id, records })).sort((a, b) => b.records - a.records);
}

export interface OneBasin { id: string; name: string }
export interface TwoBasins { both: [string, number, number][]; onlyA: [string, number][]; onlyB: [string, number][] }
/** 2027-01-02: the species two basins share, and those only one has, with their records there (species_basins.json). */
export function twoBasins(doc: any, a: string, b: string): TwoBasins {
  const out: TwoBasins = { both: [], onlyA: [], onlyB: [] };
  for (const [key, rows] of Object.entries(doc?.species || {}) as [string, any[][]][]) {
    const n = (id: string) => rows.reduce((s, r) => s + (String(r[0]) === id ? Number(r[2]) || 0 : 0), 0);
    const x = n(a), y = n(b);
    if (x && y) out.both.push([key, x, y]); else if (x) out.onlyA.push([key, x]); else if (y) out.onlyB.push([key, y]);
  }
  out.both.sort((p, q) => q[1] + q[2] - p[1] - p[2]);
  out.onlyA.sort((p, q) => q[1] - p[1]);
  out.onlyB.sort((p, q) => q[1] - p[1]);
  return out;
}

/** The comparison of two basins chosen on the simplified map: species only. Climate and habitat need the full map, and it says so. */
export function twoBasinsHtml(t: TwoBasins, a: OneBasin, b: OneBasin, nameOf: (key: string) => string, group: string): string {
  const num = (n: number) => n.toLocaleString("en-US"), species = (n: number) => `${num(n)} species`;
  const page = (x: OneBasin) => `<a href="/river?basin=${esc(x.id)}">${esc(x.name)}</a>`;
  const list = (title: string, rows: string[]) => `<section><h3>${title}</h3>${rows.length ? `<ul class="sm-two">${rows.join("")}</ul>` : `<p class="muted-note">None.</p>`}</section>`;
  return `<h2 id="sm-compare-title">${esc(a.name)} and ${esc(b.name)}</h2>
    <p>${esc(group)}: ${species(t.both.length + t.onlyA.length)} recorded in ${page(a)}, ${species(t.both.length + t.onlyB.length)} in ${page(b)}, ${num(t.both.length)} of them in both.</p>
    ${list(`In both (${num(t.both.length)})`, t.both.map(([k, x, y]) => `<li><em>${esc(nameOf(k))}</em> <span>${num(x)} and ${counted(y, "record")}</span></li>`))}
    ${list(`Only in ${esc(a.name)} (${num(t.onlyA.length)})`, t.onlyA.map(([k, x]) => `<li><em>${esc(nameOf(k))}</em> <span>${num(x)} record${x === 1 ? "" : "s"}</span></li>`))}
    ${list(`Only in ${esc(b.name)} (${num(t.onlyB.length)})`, t.onlyB.map(([k, x]) => `<li><em>${esc(nameOf(k))}</em> <span>${num(x)} record${x === 1 ? "" : "s"}</span></li>`))}
    <p class="muted-note">No record does not mean that a species is absent. The full map, in a browser with WebGL graphics, also compares climate and habitat.</p>`;
}

/** 2027-01-01: the basins' colors, by their records, and what the key beside the map says. They were all one green, without a key. */
export const SIMPLE_BANDS: { from: number; label: string; color: string }[] = [
  { from: 1, label: "1–9", color: "#74c7b8" }, { from: 10, label: "10–99", color: "#2a9d8f" }, { from: 100, label: "100–999", color: "#13706a" }, { from: 1000, label: "1,000 or more", color: "#0b3b45" },
];
export const bandOf = (records: number): number => { let n = 0; SIMPLE_BANDS.forEach((b, i) => { if (records >= b.from) n = i; }); return n; };
export const simpleKeyHtml = (): string => `<span class="sm-key"><span>Records in each basin:</span> ${SIMPLE_BANDS.map((b) => `<span><i style="background:${b.color}"></i>${b.label}</span>`).join(" ")}</span>`;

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
  const link = (b: BasinRecords, inner: string) => `<a href="/river?basin=${esc(b.id)}" data-basin="${esc(b.id)}" aria-label="${esc(title(b, v.name(b.id)))}"><title>${esc(title(b, v.name(b.id)))}</title>${inner}</a>`;
  const few = v.basins.length <= MOST_OUTLINES;
  return v.basins.map((b) => {
    const d = few && shapes.has(b.id) ? pathOf(shapes.get(b.id)!, f) : "";
    if (d) return link(b, `<path class="sm-basin" style="--sm:${SIMPLE_BANDS[bandOf(b.records)].color}" d="${d}" />`);
    const at = v.centre(b.id);
    if (!at) return "";
    const p = pathOf([[at, at, at]], f).match(/-?[\d.]+/g);
    return p ? link(b, `<circle class="sm-dot" style="--sm:${SIMPLE_BANDS[bandOf(b.records)].color}" cx="${p[0]}" cy="${p[1]}" r="${(few ? 6 : 2.2 + Math.min(4, Math.log10(1 + b.records))).toFixed(1)}" />`) : "";
  }).join("");
}

/** Fishes that live only in a lake: its shore, or the lake, each a link to its page. */
export function shoresSvg(v: SimpleView, f: Frame): string {
  return (v.shores || []).map((s) => { const d = pathOf(s.rings, f); return d ? `<a href="/lake?id=${esc(s.lake)}" aria-label="${esc(s.name)}. Open its page."><title>${esc(s.name)}</title><path class="mini-${s.kind}" d="${s.kind === "shore" ? d.replace(/Z/g, "") : d}" /></a>` : ""; }).join("");
}

/** 2027-01-02: what the picture is cut to: the outlines of the basins with nearly all of the records, where these fill it
 *  better than the box of the full map, which is made for points and reaches to the odd one far away. The Yucatán molly lay
 *  at the lower edge, under the note, with the whole Gulf above it, and was reported as a shifted map. */
export function focusOf(v: SimpleView, shapes: Map<string, Ring[]>): Ring[] {
  const [w, s, e, n] = v.box || [], inBox = v.basins.filter((b) => { const c = v.centre(b.id); return c && c[0] >= w && c[0] <= e && c[1] >= s && c[1] <= n; });
  const box = [boxRing(v.box)], total = inBox.reduce((m, b) => m + b.records, 0), rings: Ring[] = [];
  if (!v.box || v.places.length || v.shores?.length) return box;
  let sum = 0;
  for (const b of inBox) {
    if (sum >= total * 0.95) break;
    const own = shapes.get(b.id);
    if (!own) return box;
    rings.push(...own);
    sum += b.records;
  }
  return rings.length && closeFrame(rings, v.width, v.height).z > closeFrame(box, v.width, v.height).z ? rings : box;
}

/** What the picture shows, as the full map would say it: for the list of species in view. */
export function boundsOf(f: Frame): { west: number; south: number; east: number; north: number } {
  const world = 256 * 2 ** f.z, lon = (x: number) => (x / world) * 360 - 180, lat = (y: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / world))) * 180) / Math.PI;
  return { west: lon(f.x), east: lon(f.x + f.w), north: lat(Math.max(0, f.y)), south: lat(Math.min(world, f.y + f.h)) };
}

/** Draws the map into its box. `still`: whether it is still wanted once the outlines are here. */
export async function drawSimpleMap(container: HTMLElement, v: SimpleView, still: () => boolean): Promise<Frame | null> {
  const [places, shapes] = await Promise.all([placeShapes(v.places), v.basins.length <= MOST_OUTLINES ? shapesById(v.basins.map((b) => b.id)) : new Map<string, Ring[]>()]);
  if (!still()) return null;
  const rings = focusOf(v, shapes), f = closeFrame(rings, v.width, v.height);
  if (v.under && f.z > 1) f.y = Math.round(f.y + (v.under * f.h) / v.height / 2); // the note over the lower edge covers nothing that was asked for
  container.innerHTML = `<svg class="simple-map" viewBox="0 0 ${f.w} ${f.h}" preserveAspectRatio="xMidYMid slice" role="group" aria-label="Simplified map of the river basins with records">
      <g class="mini-land"></g>${tileLayers(f).join("")}<g class="mini-names"></g>
      <g class="sm-place" fill-rule="evenodd">${places.map((r) => `<path d="${pathOf(r, f)}" />`).join("")}</g>
      <g class="sm-basins" fill-rule="evenodd">${basinsSvg(v, shapes, f)}</g><g fill-rule="evenodd">${shoresSvg(v, f)}</g></svg>`;
  landWhenBare(container, f);
  return f;
}

const loaded = (href: string): Promise<HTMLImageElement | null> => new Promise((done) => {
  const img = new Image();
  img.crossOrigin = "anonymous"; // else the picture could not be saved
  img.onload = () => done(img);
  img.onerror = () => done(null);
  setTimeout(() => done(null), 15000);
  img.src = href;
});

/** 2027-01-01: the simplified map as a picture to save, with its title, key and credits: "Export map" did nothing without WebGL. */
export async function simplePicture(svg: SVGSVGElement, o: { title: string; under: string; scale: number; key: boolean; credits: string[]; code?: number[][] | null }): Promise<HTMLCanvasElement> {
  const [, , w, h] = (svg.getAttribute("viewBox") || "0 0 900 650").split(" ").map(Number), k = o.scale, pad = 14, head = 48;
  const out = document.createElement("canvas"), ctx = out.getContext("2d")!;
  const font = (px: number, weight = 400) => `${weight} ${px}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.font = font(9);
  const lines: string[] = [""];
  for (const word of o.credits.join(" · ").split(" ")) {
    const next = `${lines[lines.length - 1]} ${word}`.trim();
    if (ctx.measureText(next).width > w - 2 * pad && lines[lines.length - 1]) lines.push(word); else lines[lines.length - 1] = next;
  }
  const key = o.key ? 30 : 8;
  out.width = Math.round(w * k);
  out.height = Math.round((head + h + key + lines.length * 13 + 10) * k);
  ctx.scale(k, k);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, out.height);
  ctx.textBaseline = "top";
  ctx.fillStyle = "#0b2538";
  ctx.font = font(17, 600);
  ctx.fillText(o.title, pad, 9, w - 2 * pad);
  ctx.fillStyle = "#4b6173";
  ctx.font = font(11);
  ctx.fillText(o.under, pad, 30, w - 2 * pad);
  ctx.save();
  ctx.translate(0, head);
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.clip();
  ctx.fillStyle = getComputedStyle(svg).backgroundColor || "#d9e8f2";
  ctx.fillRect(0, 0, w, h);
  const parts = [...svg.querySelectorAll("image, path, circle, text")] as any[];
  const tiles = new Map(await Promise.all(parts.filter((e) => e.tagName === "image").map(async (e) => [e, await loaded(e.getAttribute("href"))] as const)));
  const at = (e: any, name: string) => Number(e.getAttribute(name)) || 0;
  for (const e of parts) { // in the order in which the page paints them
    if (e.tagName === "image") { const t = tiles.get(e); if (t) ctx.drawImage(t, at(e, "x"), at(e, "y"), at(e, "width"), at(e, "height")); continue; }
    const css = getComputedStyle(e);
    if (e.tagName === "text") {
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = font(11, 600); ctx.lineWidth = 3; ctx.strokeStyle = "#fff"; ctx.fillStyle = css.fill;
      ctx.strokeText(e.textContent, at(e, "x"), at(e, "y")); ctx.fillText(e.textContent, at(e, "x"), at(e, "y"));
      continue;
    }
    const shape = e.tagName === "circle" ? new Path2D() : new Path2D(e.getAttribute("d") || "");
    if (e.tagName === "circle") shape.arc(at(e, "cx"), at(e, "cy"), at(e, "r"), 0, 2 * Math.PI);
    if (css.fill !== "none") { ctx.globalAlpha = Number(css.fillOpacity); ctx.fillStyle = css.fill; ctx.fill(shape, "evenodd"); ctx.globalAlpha = 1; }
    if (css.stroke !== "none") { ctx.strokeStyle = css.stroke; ctx.lineWidth = parseFloat(css.strokeWidth) || 1; ctx.setLineDash(css.strokeDasharray === "none" ? [] : css.strokeDasharray.split(/[ ,]+/).map(parseFloat)); ctx.stroke(shape); ctx.setLineDash([]); }
  }
  if (o.code) {
    const cell = Math.max(2, Math.floor(110 / o.code.length)), x = w - cell * o.code.length - pad, y = h - cell * o.code.length - pad;
    ctx.fillStyle = "#fff"; ctx.fillRect(x, y, cell * o.code.length, cell * o.code.length);
    ctx.fillStyle = "#000";
    o.code.forEach((row, j) => row.forEach((on, i) => { if (on) ctx.fillRect(x + i * cell, y + j * cell, cell, cell); }));
  }
  ctx.restore();
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  let y = head + h + 8;
  if (o.key) {
    let x = pad;
    ctx.font = font(10, 600); ctx.fillStyle = "#13222e"; ctx.fillText("Records in each river basin", x, y + 2); x += ctx.measureText("Records in each river basin").width + 14;
    ctx.font = font(10);
    for (const b of SIMPLE_BANDS) { ctx.fillStyle = b.color; ctx.fillRect(x, y + 2, 10, 10); ctx.fillStyle = "#4b6173"; ctx.fillText(b.label, x + 14, y + 2); x += 28 + ctx.measureText(b.label).width; }
    y += 22;
  }
  ctx.font = font(9);
  ctx.fillStyle = "#4b6173";
  lines.forEach((l, i) => ctx.fillText(l, pad, y + i * 13));
  return out;
}
