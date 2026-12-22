// 2026-12-21: a host's saved view of an embed (basinmap:getViewState / basinmap:restoreViewState, embed.html#view-state).
// View settings only: camera, background, basin colouring and detail, public layers, opacity. No points, selections,
// filters, tours or anything about the visitor. Pure checks here (tests/viewsnapshot.test.mts); app.ts captures and
// applies a snapshot through the map's own controls.

import { OPACITY_LAYERS } from "./relief.ts";

export const SNAPSHOT_SCHEMA = 1;
export const SNAPSHOT_MAX_BYTES = 8192;
export const SNAPSHOT_LAYERS = ["records", "approved", "rivers", "riverTemperature", "lakes", "springs", "huc8"] as const;
export type SnapshotLayer = typeof SNAPSHOT_LAYERS[number];
const MONTH_SCALES = ["auto", "lock", "month", "tropical"];

export interface ViewSnapshot {
  schema: number;
  dataset?: string;
  release?: string;
  camera?: { lng: number; lat: number; zoom: number; bearing: number; pitch: number };
  background?: string; // basemap id, "gibs" or "none" (as the address's bg=)
  date?: string; // satellite date (gibs)
  hillshade?: boolean;
  elevation?: boolean;
  terrain?: number; // 3D terrain exaggeration; 0 = off
  basins?: boolean; // basin layer shown
  level?: string; // "auto" or "03", "06", ...
  metric?: string; // basin colouring id
  month?: number; // 0-11, for monthly colourings
  monthScale?: string;
  threshold?: number; // wet or dry season threshold, mm
  seasonTotal?: boolean;
  opacity?: Record<string, number>;
  layers?: Partial<Record<SnapshotLayer, boolean>>;
}

export type SnapshotResult = { ok: true; state: ViewSnapshot; ignored: string[] } | { ok: false; code: "unsupported_schema" | "invalid_state"; message: string };

const ID = /^[a-z0-9][a-z0-9_-]{0,47}$/i;
const fin = (v: unknown, lo: number, hi: number) => typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;

/** 2026-12-21: a request's id, echoed in the answer: 1–64 of letters, digits, _ . : - or a whole number. */
export function validRequestId(v: unknown): boolean {
  return (typeof v === "string" && /^[A-Za-z0-9_.:-]{1,64}$/.test(v)) || (typeof v === "number" && Number.isSafeInteger(v) && v >= 0);
}

/** Check a snapshot from a host. Known fields with a wrong type or range reject the whole snapshot (nothing is
 * applied); unknown fields, unknown layers and unknown opacity keys are ignored and listed, for newer snapshots. */
export function parseSnapshot(raw: unknown): SnapshotResult {
  const bad = (message: string): SnapshotResult => ({ ok: false, code: "invalid_state", message });
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return bad("state is not an object");
  let size = 0;
  try { size = JSON.stringify(raw).length; } catch (_err) { return bad("state cannot be read"); }
  if (size > SNAPSHOT_MAX_BYTES) return bad(`state is larger than ${SNAPSHOT_MAX_BYTES} bytes`);
  const r: any = raw;
  if (typeof r.schema !== "number" || !Number.isInteger(r.schema)) return bad("schema is missing");
  if (r.schema !== SNAPSHOT_SCHEMA) return { ok: false, code: "unsupported_schema", message: `schema ${r.schema} is not supported (this map reads ${SNAPSHOT_SCHEMA})` };
  const s: ViewSnapshot = { schema: SNAPSHOT_SCHEMA };
  const ignored: string[] = [];
  const known = new Set(["schema", "dataset", "release", "camera", "background", "date", "hillshade", "elevation", "terrain", "basins", "level",
    "metric", "month", "monthScale", "threshold", "seasonTotal", "opacity", "layers"]);
  for (const k of Object.keys(r)) if (!known.has(k)) ignored.push(k);
  if (r.dataset !== undefined) { if (typeof r.dataset !== "string" || !ID.test(r.dataset)) return bad("dataset"); s.dataset = r.dataset; }
  if (r.release !== undefined) { if (typeof r.release !== "string" || !/^v\d[\w.-]{0,47}$/.test(r.release)) return bad("release"); s.release = r.release; }
  if (r.camera !== undefined) {
    const c = r.camera;
    if (!c || typeof c !== "object" || !fin(c.lng, -540, 540) || !fin(c.lat, -85.06, 85.06) || !fin(c.zoom, 0, 24)
      || !fin(c.bearing ?? 0, -360, 360) || !fin(c.pitch ?? 0, 0, 85)) return bad("camera");
    s.camera = { lng: c.lng, lat: c.lat, zoom: c.zoom, bearing: c.bearing ?? 0, pitch: c.pitch ?? 0 };
  }
  if (r.background !== undefined) { if (typeof r.background !== "string" || !ID.test(r.background)) return bad("background"); s.background = r.background; }
  if (r.date !== undefined) { if (typeof r.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) return bad("date"); s.date = r.date; }
  for (const k of ["hillshade", "elevation", "basins", "seasonTotal"] as const) {
    if (r[k] !== undefined) { if (typeof r[k] !== "boolean") return bad(k); (s as any)[k] = r[k]; }
  }
  if (r.terrain !== undefined) { if (!fin(r.terrain, 0, 5)) return bad("terrain"); s.terrain = r.terrain; }
  if (r.level !== undefined) { if (typeof r.level !== "string" || !/^(auto|\d{2})$/.test(r.level)) return bad("level"); s.level = r.level; }
  if (r.metric !== undefined) { if (typeof r.metric !== "string" || !/^[a-z0-9_]{1,48}$/.test(r.metric)) return bad("metric"); s.metric = r.metric; }
  if (r.month !== undefined) { if (!Number.isInteger(r.month) || r.month < 0 || r.month > 11) return bad("month"); s.month = r.month; }
  if (r.monthScale !== undefined) { if (!MONTH_SCALES.includes(r.monthScale)) return bad("monthScale"); s.monthScale = r.monthScale; }
  if (r.threshold !== undefined) { if (!fin(r.threshold, 0, 5000)) return bad("threshold"); s.threshold = r.threshold; }
  if (r.opacity !== undefined) {
    if (!r.opacity || typeof r.opacity !== "object" || Array.isArray(r.opacity)) return bad("opacity");
    const keys = new Set(OPACITY_LAYERS.map((l) => l.key));
    s.opacity = {};
    for (const [k, v] of Object.entries(r.opacity)) {
      if (!keys.has(k)) { ignored.push(`opacity.${k}`); continue; }
      if (!fin(v, 0, 1)) return bad(`opacity.${k}`);
      s.opacity[k] = v as number;
    }
  }
  if (r.layers !== undefined) {
    if (!r.layers || typeof r.layers !== "object" || Array.isArray(r.layers)) return bad("layers");
    s.layers = {};
    for (const [k, v] of Object.entries(r.layers)) {
      if (!(SNAPSHOT_LAYERS as readonly string[]).includes(k)) { ignored.push(`layers.${k}`); continue; }
      if (typeof v !== "boolean") return bad(`layers.${k}`);
      (s.layers as any)[k] = v;
    }
  }
  return { ok: true, state: s, ignored };
}

/** Rounded so a snapshot is stable and short (about 1 m at the equator, 0.01 zoom). */
export function roundCamera(c: { lng: number; lat: number; zoom: number; bearing: number; pitch: number }): ViewSnapshot["camera"] {
  const r = (v: number, d: number) => Math.round(v * 10 ** d) / 10 ** d;
  return { lng: r(c.lng, 5), lat: r(c.lat, 5), zoom: r(c.zoom, 2), bearing: r(c.bearing, 1), pitch: r(c.pitch, 1) };
}

/** 2026-12-22: whether the map's look (colours, layers, background, relief) differs from an earlier snapshot. The
 *  camera does not count, nor a layer the earlier one did not list, as long as it is off. */
export function lookChanged(before: ViewSnapshot, now: ViewSnapshot): boolean {
  const plain = (s: ViewSnapshot) => {
    const { camera: _c, release: _r, dataset: _d, layers: _l, ...rest } = s as any;
    return JSON.stringify(Object.keys(rest).sort().map((k) => [k, k === "opacity" ? Object.entries(rest[k] || {}).sort() : rest[k]]));
  };
  if (plain(before) !== plain(now)) return true;
  const a: any = before.layers || {}, b: any = now.layers || {};
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].some((k) => k in b && Boolean(a[k]) !== Boolean(b[k]));
}
