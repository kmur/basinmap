// 2026-12-26: a still satellite picture for /habitat: a river basin with its outline, or one place with a ring round it.
// Sentinel-2 cloudless 2016 by EOX (CC BY 4.0), the same as the map's satellite background, and over it, if wanted, the
// months of a year in which each spot is under water (JRC Global Surface Water, Pekel and others 2016, free to use with
// credit). Neither goes through our Worker. No map library, like minimap.ts. Tests: tests/biotope.test.mts.
import { BASEMAPS } from "./explore.ts";
import { frameOf, mainRings, pathOf, tilesOf, westOf, type Frame, type Ring } from "./minimap.ts";

export const SAT_W = 760, SAT_H = 460;
export const SAT_MIN = 5, SAT_MAX = 14; // zoom steps that both sources have, 14 with the water drawn from step 13
const WATER_MAX = 13;
const WATER = "https://storage.googleapis.com/global-surface-water/tiles2021/seasonality/{z}/{x}/{y}.png";
const TILE = 256;

const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as any)[c]);
const fill = (url: string, z: number, x: number, y: number) => url.replace("{z}", String(z)).replace("{y}", String(y)).replace("{x}", String(x));

/** The frame round one place. */
export function frameAt(lon: number, lat: number, z: number, w = SAT_W, h = SAT_H): Frame {
  const world = TILE * 2 ** z, s = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180);
  return { z, w, h, x: Math.round(((lon + 180) / 360) * world - w / 2), y: Math.round((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * world - h / 2) };
}

/** The frame of a whole basin. */
export function frameOfBasin(rings: Ring[], w = SAT_W, h = SAT_H): Frame {
  const main = mainRings(rings);
  return frameOf(main, westOf(main), 11, w, h);
}

/** The bar for the scale: a round length and its pixels in the picture. */
export function scaleOf(f: Frame): { px: number; text: string } {
  const world = TILE * 2 ** f.z, n = Math.PI * (1 - (2 * (f.y + f.h / 2)) / world);
  const metres = (40075016.686 * Math.cos(Math.atan(Math.sinh(n)))) / world;
  const want = metres * f.w * 0.2, step = 10 ** Math.floor(Math.log10(want));
  const m = [5, 2, 1].map((k) => k * step).find((x) => x <= want)!;
  return { px: m / metres, text: m >= 1000 ? `${m / 1000} km` : `${m} m` };
}

export interface Sat { frame: Frame; rings: Ring[]; spot?: boolean; water: boolean; label: string }

export function satHtml(s: Sat): string {
  const f = s.frame, land = BASEMAPS.find((b) => b.id === "satellite")!.tiles[0];
  const layer = (url: string, z: number, cls: string) => {
    const k = 2 ** (f.z - z); // a source without this zoom step is drawn from the one below, larger
    return tilesOf({ z, x: f.x / k, y: f.y / k, w: f.w / k, h: f.h / k }).map((t) => `<image class="${cls}" href="${esc(fill(url, z, t.x, t.y))}" x="${t.left * k}" y="${t.top * k}" width="${TILE * k + 0.5}" height="${TILE * k + 0.5}" />`).join("");
  };
  const bar = scaleOf(f), d = pathOf(s.rings, f);
  return `<svg class="sat" viewBox="0 0 ${f.w} ${f.h}" role="img" aria-label="${esc(s.label)}"><rect width="${f.w}" height="${f.h}" fill="#1d2b2a" />
    <g class="sat-land">${layer(land, f.z, "")}</g>${s.water ? layer(WATER, Math.min(f.z, WATER_MAX), "sat-water") : ""}
    ${d ? `<path class="sat-edge-under" d="${d}" /><path class="sat-edge" d="${d}" />` : ""}
    ${s.spot ? `<circle class="sat-ring" cx="${f.w / 2}" cy="${f.h / 2}" r="15" />` : ""}
    <g transform="translate(14 ${f.h - 16})"><path d="M0 -6V0H${bar.px.toFixed(1)}V-6" fill="none" stroke="#fff" stroke-width="2" /><text x="${(bar.px + 8).toFixed(1)}" y="0" fill="#fff" font-size="13">${esc(bar.text)}</text></g></svg>`;
}

export const SAT_CREDIT = `Satellite picture: <a href="https://s2maps.eu" target="_blank" rel="noopener noreferrer">Sentinel-2 cloudless</a> by <a href="https://eox.at" target="_blank" rel="noopener noreferrer">EOX IT Services GmbH</a> (contains modified Copernicus Sentinel data 2016 and 2017), CC BY 4.0, shown brighter. Many days joined into one, so it shows no season.`;
export const WATER_CREDIT = `Water: <a href="https://global-surface-water.appspot.com" target="_blank" rel="noopener noreferrer">Global Surface Water</a>, EC JRC/Google (Pekel and others 2016), the year 2021. Streams under trees or narrower than about 30 m do not show.`;
