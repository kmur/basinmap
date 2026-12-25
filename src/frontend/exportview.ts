// Stage 12f: export polish. Social sizes, image descriptions (alt text) and QR codes for exported maps.
// Pure helpers (no DOM), unit-tested in tests/exportview.test.mts; app.ts does the canvas work.

import { qrMatrix } from "./qr.ts";

export interface ExportSize {
  id: string;
  label: string;
  width: number; // 0 = as on screen
  height: number;
}

export const EXPORT_SIZES: ExportSize[] = [
  { id: "screen", label: "As on screen", width: 0, height: 0 },
  { id: "square", label: "Square 1080 × 1080 (Instagram and similar)", width: 1080, height: 1080 },
  { id: "landscape", label: "Landscape 1200 × 630 (link previews, most social sites)", width: 1200, height: 630 },
];

export function exportSizeById(id: string): ExportSize {
  return EXPORT_SIZES.find((s) => s.id === id) || EXPORT_SIZES[0];
}

/**
 * Centre crop of the map picture so that, after the title, legend and credits (``extra`` pixels in
 * total) are added, the whole image has the target aspect ratio. Keeps as much map as possible.
 */
export function cropForAspect(mapW: number, mapH: number, extra: number, targetW: number, targetH: number): { sx: number; sy: number; w: number; h: number } {
  const aspect = targetW / targetH;
  let w = mapW;
  let h = Math.round(w / aspect - extra);
  if (h > mapH || h < Math.round(mapW * 0.25)) {
    h = mapH;
    w = Math.round(aspect * (h + extra));
    if (w > mapW) {
      w = mapW;
      h = Math.max(Math.round(mapW * 0.25), Math.min(mapH, Math.round(w / aspect - extra)));
    }
  }
  w = Math.max(1, Math.min(mapW, w));
  h = Math.max(1, Math.min(mapH, h));
  return { sx: Math.round((mapW - w) / 2), sy: Math.round((mapH - h) / 2), w, h };
}

export interface ExportInfo {
  title: string;
  dataset: string;
  release: string;
  doi: string;
  background: string;
  layers: string[]; // what is drawn, in plain words
  metric: string; // basin colouring with its range or bands
  selection: string; // species/taxon selection, or ""
  bounds: number[] | null; // [west, south, east, north]
  credits: string[];
  link: string;
  everyMap?: boolean; // the colours count the records of every map
}

function lon(v: number): string {
  const a = Math.abs(v);
  return `${Math.round(a * 10) / 10}°${v < 0 ? "W" : v > 0 ? "E" : ""}`;
}

function lat(v: number): string {
  const a = Math.abs(v);
  return `${Math.round(a * 10) / 10}°${v < 0 ? "S" : v > 0 ? "N" : ""}`;
}

/** 2026-12-25: colours over every map stand on every map's records, not on the open map's download alone. */
export const EVERY_MAP_CREDIT = "Data: GBIF.org occurrence downloads of every map on basinmap.org; DOIs: basinmap.org/?report=maps";

/** What an export is called until someone renames it: the taxon shown and its map, or the colours when no records are. */
export function exportTitle(i: { map: string; taxon: string; everyMap: string }): string {
  if (i.everyMap) return i.everyMap === "Fish species, all maps" ? "Fish species recorded in each river basin" : i.everyMap;
  return i.taxon ? `${i.taxon}: ${i.map}` : i.map;
}

/** Plain-language image description for alt text, kept under about 1,000 characters for social sites. */
export function describeExport(i: ExportInfo): string {
  const parts: string[] = [];
  parts.push(`Map titled “${i.title}” from basinmap.org${i.dataset ? `, dataset ${i.dataset}` : ""}, release ${i.release}.`);
  if (i.metric) parts.push(`River basins are coloured by ${i.metric}.`);
  if (i.layers.length) parts.push(`Shown: ${i.layers.join("; ")}.`);
  if (i.selection) parts.push(`Records are highlighted for ${i.selection}.`);
  if (i.bounds && i.bounds.length === 4) {
    const [w, s, e, n] = i.bounds;
    if (e - w >= 300) parts.push("The view covers the whole world.");
    else parts.push(`The view spans about ${lon(w)} to ${lon(e)} and ${lat(s)} to ${lat(n)}.`);
  }
  if (i.background) parts.push(`Background: ${i.background}.`);
  parts.push(`${[i.everyMap ? EVERY_MAP_CREDIT : "", i.doi ? `${i.everyMap ? "dots" : "Data"}: GBIF.org occurrence download doi:${i.doi}` : ""].filter(Boolean).join("; ")}; HydroBASINS; ${i.credits.join("; ")}.`);
  if (i.link) parts.push(`Interactive map: ${i.link}`);
  let text = parts.join(" ");
  if (text.length > 1000) text = `${text.slice(0, 997)}…`;
  return text;
}

/** QR modules with a quiet zone of four modules, as rows of 0/1 (for drawing on a canvas). */
export function qrWithQuietZone(text: string): number[][] {
  const m = qrMatrix(text);
  const n = m.length + 8;
  const out: number[][] = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let y = 0; y < m.length; y++) for (let x = 0; x < m.length; x++) out[y + 4][x + 4] = m[y][x] ? 1 : 0;
  return out;
}

/** File name for the description that goes with an exported image. */
export function descriptionFileName(imageName: string): string {
  return imageName.replace(/\.(png|pdf)$/i, "") + "-description.txt";
}
