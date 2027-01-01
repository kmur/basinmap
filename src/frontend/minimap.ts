// 2026-12-25: the small map at the head of a river's page and of a place's page: the light terrain of the big map with
// the basin, country or state filled in, a link to the big map. It is a still picture: a handful of the basemap's tiles
// and an outline drawn over them, no map library. Outlines: /basin-shapes and /country-shapes, static files made by
// data-pipeline/place_shapes.py. The sums are pure helpers, unit-tested in tests/minimap.test.mts.
import { BASEMAPS } from "./explore.ts";
import { readJson } from "./riverdata.ts";

export type Ring = [number, number][]; // [longitude, latitude]
export interface Frame { z: number; x: number; y: number; w: number; h: number } // the corner in pixels of the world at zoom z

export const MINI_W = 340, MINI_H = 250;
const TILE = 256;
const FILLS = 0.72; // at most this share of the picture is the shape: the rest shows where it lies
const SMALL = 16; // pixels: a shape smaller than this gets a circle round it

/** "<units to a degree> <ring> <ring> …", each ring an encoded polyline, latitude first. */
export function decodeShape(text: string): Ring[] {
  const [units, ...rings] = String(text || "").split(" ");
  const u = Number(units);
  if (!(u > 0)) return [];
  return rings.map((s) => {
    const out: Ring = [];
    let i = 0, lat = 0, lon = 0;
    const next = () => { let v = 0, shift = 0, b = 0; do { b = s.charCodeAt(i++) - 63; v |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20 && i < s.length); return v & 1 ? ~(v >> 1) : v >> 1; };
    while (i < s.length) { lat += next(); lon += next(); out.push([lon / u, lat / u]); }
    return out;
  }).filter((r) => r.length > 2);
}

const areaOf = (r: Ring) => Math.abs(r.reduce((n, [x, y], i) => { const [a, b] = r[(i + 1) % r.length]; return n + x * b - a * y; }, 0)) / 2 * Math.cos((r[0][1] * Math.PI) / 180);

/** The rings that matter for the frame: nearly all of the land, without far specks (Easter Island, the Azores, Rodrigues). */
export function mainRings(rings: Ring[]): Ring[] {
  const by = rings.map((r) => ({ r, a: areaOf(r) })).sort((a, b) => b.a - a.a);
  const all = by.reduce((n, x) => n + x.a, 0);
  let sum = 0;
  return by.filter((x) => { const want = sum < all * 0.94; sum += x.a; return want; }).map((x) => x.r);
}

/** Where to cut the globe so that the shapes stay in one piece: the longitude at which the widest empty stretch ends. */
export function westOf(rings: Ring[]): number {
  const spans = rings.map((r) => { const xs = r.map((p) => p[0]); return [Math.min(...xs), Math.max(...xs)]; }).sort((a, b) => a[0] - b[0]);
  if (!spans.length) return -180;
  let west = spans[0][0], end = spans[0][1], widest = 0;
  for (const [a, b] of spans.slice(1)) {
    if (a - end > widest) { widest = a - end; west = a; }
    end = Math.max(end, b);
  }
  return spans[0][0] + 360 - end >= widest ? spans[0][0] : west;
}

const px = (lon: number, z: number) => ((lon + 180) / 360) * TILE * 2 ** z;
const py = (lat: number, z: number) => {
  const s = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180);
  return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * TILE * 2 ** z;
};
const east = (lon: number, west: number) => (lon < west - 1e-9 ? lon + 360 : lon);

/** The whole zoom step that shows these rings with the land around them, and their middle in pixels of the world. */
function fit(rings: Ring[], west: number, maxZoom: number, w: number, h: number): { z: number; cx: number; cy: number } {
  const pts = rings.flat();
  const xs = pts.map((p) => east(p[0], west)), ys = pts.map((p) => p[1]);
  const [x0, x1] = [xs.reduce((a, b) => Math.min(a, b), 999), xs.reduce((a, b) => Math.max(a, b), -999)];
  const [y0, y1] = [ys.reduce((a, b) => Math.min(a, b), 99), ys.reduce((a, b) => Math.max(a, b), -99)];
  let z = maxZoom;
  while (z > 0 && (px(x1, z) - px(x0, z) > w * FILLS || py(y0, z) - py(y1, z) > h * FILLS)) z--;
  return { z, cx: (px(x0, z) + px(x1, z)) / 2, cy: (py(y0, z) + py(y1, z)) / 2 };
}

/** The part of the world map in the picture; it does not reach over the poles. */
export function frameOf(rings: Ring[], west: number, maxZoom: number, w = MINI_W, h = MINI_H): Frame {
  const { z, cx, cy } = fit(rings, west, maxZoom, w, h);
  const y = cy - h / 2, world = TILE * 2 ** z;
  return { z, w, h, x: Math.round(cx - w / 2), y: Math.round(world > h ? Math.max(0, Math.min(world - h, y)) : (world - h) / 2) };
}

/** The tiles under the frame, and where each goes in the picture. */
export function tilesOf(f: Frame): { x: number; y: number; left: number; top: number }[] {
  const n = 2 ** f.z, out: { x: number; y: number; left: number; top: number }[] = [];
  for (let ty = Math.max(0, Math.floor(f.y / TILE)); ty < n && ty * TILE < f.y + f.h; ty++) {
    for (let tx = Math.floor(f.x / TILE); tx * TILE < f.x + f.w; tx++) out.push({ x: ((tx % n) + n) % n, y: ty, left: tx * TILE - f.x, top: ty * TILE - f.y });
  }
  return out;
}

/** Points in the picture, moved round the globe as one to where they are nearest its middle. */
function inPicture(pts: Ring, f: Frame): [number, number][] {
  const xs = pts.map((p) => px(p[0], f.z)), world = TILE * 2 ** f.z;
  const turn = Math.round((f.x + f.w / 2 - (Math.min(...xs) + Math.max(...xs)) / 2) / world) * world;
  return pts.map((p, i) => [xs[i] + turn - f.x, py(p[1], f.z) - f.y]);
}

/** An SVG path of the rings; those out of the picture are left out. */
export function pathOf(rings: Ring[], f: Frame): string {
  return rings.map((r) => {
    const p = inPicture(r, f);
    const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
    if (Math.max(...xs) < 0 || Math.min(...xs) > f.w || Math.max(...ys) < 0 || Math.min(...ys) > f.h) return "";
    return `M${p.map((q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join("L")}Z`;
  }).join("");
}

/** A lake or stretches of its shore (lakefish.ts), for fishes that live in no basin. */
export interface Shore { kind: "shore" | "open" | "edge"; rings: Ring[]; color: string }
export interface Mini { shores?: Shore[]; shapes: Ring[][]; spot?: [number, number]; href: string; label: string; maxZoom?: number;
  colors?: string[]; // one a shape, for species side by side (2026-12-26); every shape then keeps its own line
  size?: [number, number] }

const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as any)[c]);

/** The picture, "" when there is nothing to show. A spot is a small basin inside the shape, whose own outline we have not. */
export function miniHtml(m: Mini): string {
  const shores = (m.shores || []).filter((s) => s.rings.length), rings = [...m.shapes.flat(), ...shores.flatMap((s) => s.rings)];
  if (!rings.length) return "";
  const main = mainRings(rings), west = westOf(main);
  let f = frameOf(main, west, m.maxZoom ?? 9, ...(m.size || []));
  // a range round the world on a broad picture: the whole world once, not twice side by side
  if (m.size && TILE * 2 ** f.z < f.w) { const z = Math.ceil(Math.log2(f.w / TILE)), w = TILE * 2 ** z, h = Math.round(w * 0.58); f = { z, w, h, x: Math.round(-w / 2 + px(11, z)), y: Math.round((w - h) * 0.42) }; }
  const paths = m.shapes.map((s) => pathOf(s, f)).filter(Boolean);
  const pts = main.flatMap((x) => inPicture(x, f));
  const wide = Math.max(...[0, 1].map((k) => pts.reduce((a, p) => Math.max(a, p[k]), -1e9) - pts.reduce((a, p) => Math.min(a, p[k]), 1e9)));
  const spot = m.spot && m.spot.every(Number.isFinite) ? inPicture([m.spot], f)[0] : null;
  const [terrain, names] = tileLayers(f);
  const d = paths.map((p) => `<path d="${p}" />`).join("");
  const drawn = m.colors ? `<g class="mini-own" fill-rule="evenodd">${m.shapes.map((s, i) => { const p = pathOf(s, f); return p ? `<path d="${p}" fill="${esc(m.colors![i])}" stroke="${esc(m.colors![i])}" />` : ""; }).join("")}</g>`
    : `<g class="mini-fill" fill-rule="evenodd">${d}</g><g class="mini-line" mask="url(#mini-out)">${d}</g>`;
  const wet = shores.map((s) => { const p = pathOf(s.rings, f), c = s.color ? ` style="--c:${esc(s.color)}"` : ""; return p ? `<path class="mini-${s.kind}"${c} d="${s.kind === "shore" ? p.replace(/Z/g, "") : p}" />` : ""; }).join("");
  const tag = m.href ? "a" : "div"; // without an address it is only a picture
  // the line goes round all shapes together: drawn broad, and masked out inside them
  return `<${tag} class="mini"${m.href ? ` href="${esc(m.href)}"` : ` role="img"`} aria-label="${esc(m.label)}">
      <svg viewBox="0 0 ${f.w} ${f.h}" data-frame="${[f.z, f.x, f.y, f.w, f.h].join(" ")}" aria-hidden="true" focusable="false"><defs><mask id="mini-out" maskUnits="userSpaceOnUse" x="0" y="0" width="${f.w}" height="${f.h}"><rect width="${f.w}" height="${f.h}" fill="#fff" /><g fill="#000" fill-rule="evenodd" stroke="#000" stroke-width="0.8">${d}</g></mask></defs>
        <g class="mini-land"></g>
        ${terrain}
        ${drawn}${wet ? `<g fill-rule="evenodd">${wet}</g>` : ""}
        ${names}
        <g class="mini-names"></g>
        ${spot ? `<circle class="mini-spot" cx="${spot[0].toFixed(1)}" cy="${spot[1].toFixed(1)}" r="6" />` : wide < SMALL ? `<circle class="mini-ring" cx="${f.w / 2}" cy="${f.h / 2}" r="${SMALL}" />` : ""}</svg>
      ${m.href ? `<span class="mini-go" aria-hidden="true">Open the map</span>` : ""}</${tag}>
    <p class="mini-by">© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors and others, <a href="https://maps.eox.at">EOX</a></p>`;
}

/** The background map's tiles under the frame: the terrain, and its borders and names, which go over the shapes. */
export function tileLayers(f: Frame): [string, string] {
  const tiles = tilesOf(f), land = BASEMAPS[0].tiles[0];
  // a little wider than a tile: no hairlines between them when the picture is scaled
  const layer = (url: string) => tiles.map((t) => `<image href="${esc(url.replace("{z}", String(f.z)).replace("{y}", String(t.y)).replace("{x}", String(t.x)))}" x="${t.left}" y="${t.top}" width="${TILE + 0.6}" height="${TILE + 0.6}" />`).join("");
  return [layer(land), layer(land.replace("terrain-light_3857", "overlay_base_bright_3857").replace(".jpg", ".png"))];
}

/** Countries under the frame, drawn from our own outlines, and the names of those with room for one. */
export function landSvg(world: Record<string, string>, f: Frame, nameOf: (code: string) => string): { land: string; names: string } {
  let land = "", names = "";
  for (const [code, text] of Object.entries(world)) {
    const rings = decodeShape(text), d = pathOf(rings, f);
    if (!d) continue;
    land += `<path d="${d}" />`;
    // the name in the middle of what is seen of the largest part
    const pts = inPicture(rings[0], f).map(([x, y]) => [Math.max(0, Math.min(f.w, x)), Math.max(0, Math.min(f.h, y))]);
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], name = nameOf(code);
    if (x1 - x0 > name.length * 6.5 && y1 - y0 > 16) names += `<text x="${((x0 + x1) / 2).toFixed(0)}" y="${((y0 + y1) / 2).toFixed(0)}">${esc(name)}</text>`;
  }
  return { land, names };
}

const TILE_WAIT = 6000; // milliseconds: after this our own outlines are drawn under the tiles that are still missing

/** 2026-12-28: tiles come from another site and may be refused or late: each is asked for twice, and where some still lack,
 *  land and borders are drawn from our own outlines, under the tiles that did come. The picture was blank before. */
export function landWhenBare(box: HTMLElement, f: Frame): void {
  const svg = box.querySelector("svg"), ground = box.querySelector(".mini-land"), over = box.querySelector(".mini-names");
  if (!svg || !ground || !over) return;
  let drawn = false;
  const waiting = new Set(box.querySelectorAll("image"));
  const bare = () => {
    if (drawn) return;
    drawn = true;
    void file("/country-shapes/all.json").then((world) => {
      if (!world || !svg.isConnected) return;
      const inWords = typeof Intl.DisplayNames === "function" ? new Intl.DisplayNames(["en"], { type: "region" }) : null;
      const { land, names } = landSvg(world, f, (c) => { try { return inWords?.of(c) || ""; } catch (_err) { return ""; } });
      ground.innerHTML = land;
      const named = [...svg.querySelectorAll("image")].some((i) => /overlay/.test(i.getAttribute("href") || "") && !waiting.has(i));
      if (!named) over.innerHTML = names; // the tiles that came bring their own
      svg.classList.add("mini-bare");
    });
  };
  waiting.forEach((i) => {
    i.addEventListener("load", () => waiting.delete(i));
    i.addEventListener("error", () => {
      const at = i.getAttribute("href") || "";
      if (!i.dataset.again) { i.dataset.again = "1"; setTimeout(() => i.setAttribute("href", `${at}?again=1`), 1200); return; }
      i.remove(); // no broken picture
      bare();
    });
  });
  setTimeout(() => { if (waiting.size) bare(); }, TILE_WAIT);
}

/** Put the picture in its box; the box goes when there is none. */
export function drawMini(box: HTMLElement | null, m: Mini | null): void {
  if (!box) return;
  const html = m ? miniHtml(m) : "";
  if (!html) { box.remove(); return; }
  box.innerHTML = html;
  const [z, x, y, w, h] = String(box.querySelector("svg")?.dataset.frame || "").split(" ").map(Number);
  landWhenBare(box, { z, x, y, w, h });
}

const files = new Map<string, Promise<any>>();
const file = (path: string) => { if (!files.has(path)) files.set(path, readJson(path).catch(() => null)); return files.get(path)!; };

/** Outlines of level 6 or level 3 basins, given as [Pfafstetter code, HYBAS_ID]. */
export async function basinShapes(basins: [string, string][]): Promise<Ring[][]> {
  const found = await Promise.all(basins.filter(([pfaf]) => /^\d{3,}$/.test(pfaf)).map(async ([pfaf, id]) => decodeShape((await file(`/basin-shapes/${pfaf.slice(0, 3)}.json`))?.[id] || "")));
  return found.filter((r) => r.length);
}

/** Outlines of level 6 or level 3 basins by HYBAS_ID alone; those without one are missing. */
export async function shapesById(ids: string[]): Promise<Map<string, Ring[]>> {
  const where = await file("/basin-shapes/where.json"), part = new Map<string, string>(), out = new Map<string, Ring[]>();
  const want = new Set(ids);
  for (const [name, list] of Object.entries(where || {}) as [string, number[]][]) for (const id of list) if (want.has(String(id))) part.set(String(id), name);
  await Promise.all([...part].map(async ([id, name]) => { const [r] = await basinShapes([[name, id]]); if (r) out.set(id, r); }));
  return out;
}

/** Outlines of countries ("MX") and states ("US-CA"). */
export async function placeShapes(codes: string[]): Promise<Ring[][]> {
  const found = await Promise.all(codes.filter((c) => /^[A-Z0-9]{2,3}(-[A-Z0-9]+)?$/.test(c)).map(async (c) => decodeShape((await file(`/country-shapes/${c.includes("-") ? `${c.split("-")[0]}-states` : c}.json`))?.[c] || "")));
  return found.filter((r) => r.length);
}

/** The middle of the shapes and a zoom for the big map, as its address wants them. */
export function viewOf(shapes: Ring[][], width: number, height: number): string {
  const main = mainRings(shapes.flat()), west = westOf(main), { z, cx, cy } = fit(main, west, 9, width, height);
  const world = TILE * 2 ** z, lon = (cx / world) * 360 - 180, n = Math.PI * (1 - (2 * cy) / world);
  return `${(((lon + 540) % 360) - 180).toFixed(2)},${((Math.atan(Math.sinh(n)) * 180) / Math.PI).toFixed(2)},${Math.max(1, z - 1)}`; // the big map counts its zoom in tiles of 512 pixels
}
