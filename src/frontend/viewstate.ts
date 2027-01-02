// Stage 13: the whole map view in the page address, so a link (or a QR code in an export) opens
// exactly what was shared. Pure encode/parse with validation; app.ts reads and applies the state.
// Defaults are left out so links stay short. Unknown or malformed values are ignored, never trusted.

import { OPACITY_LAYERS, validImageryDate } from "./relief.ts";
import { decodeFilters, encodeFilters } from "./recordfilters.ts";
import { parseCountryCodes } from "./countrymulti.ts";
import { parseSpeciesKeys } from "./specieslink.ts";

export interface ViewState {
  dataset?: string;
  river?: string; // 2026-12-25: the open basin, when its report is not open; the page start reads it itself (app.ts)
  taxon?: { kind: string; label: string };
  moreTaxa?: { kind: string; label: string }[]; // 2026-12-13: taxon=family:A,genus:B shows several groups together
  species?: string[]; // comma-separated CoL/species keys from external links (?species=K1,K2,...)
  hide?: string[]; // basins, records, approved
  level?: string; // auto, 03, 06, 08
  metric?: string;
  together?: boolean; // 2026-12-27: all=1: rainfall and the like over all fishes, not over the open map with its dots hidden
  month?: number; // 0-11
  lockScale?: boolean;
  monthScale?: string; // 2026-12-13: "month": colours stretched over the chosen month only (ms=month)
  threshold?: number;
  seasonTotal?: boolean;
  background?: string;
  date?: string;
  date2?: string;
  compare?: boolean;
  comparePos?: number;
  hillshade?: boolean;
  elevation?: boolean;
  terrain?: number; // exaggeration; present = 3D on
  opacity?: Record<string, number>; // 0-1, only values that differ from the defaults
  years?: number[]; // [min, max]
  pin?: { level: string; id: string; shard: string };
  camera?: { lng: number; lat: number; zoom: number; bearing: number; pitch: number };
  report?: Record<string, string>; // report, level, basin, shard, country, countries (2026-12-12), species
  records?: string; // record filters, encoded by recordfilters.encodeFilters
  spread?: number; // Stage 14 spread over time: 0 = all years, else "reached by" year
  huc?: string; // 2027-01-02: the US watershed (USGS HUC-8) chosen in the left panel
  trace?: { kind: string; level: string; id: string; main: string }; // Stage 15 river trace
  risk?: string; // Stage 15 downstream at risk for the selected taxon: "intro" or "all"
  embed?: boolean; // Stage 19: the map alone, for an iframe on a partner's site
  compact?: boolean; // 2026-12-13: the compact embed for a narrow side panel (only with embed)
  layerControls?: boolean; // 2026-12-13: controls=layers, a Layers button in the embed (only with embed)
  caption?: string; // 2026-12-13: a club's caption in the embed's top bar (only with embed)
  groupLabel?: string; // 2026-12-19: label= names a species list (?species=K1,K2,...) as its sender groups it, e.g. a genus in an older sense
  pointsUrl?: string; // 2026-12-19: points=<https GeoJSON file>: a club's own points, as diamonds
  pointsLabel?: string; // pointsLabel=: what they are (plain, at most 60 characters)
  tourAt?: number[]; // 2026-12-14: tb=lon,lat: where the tour zooms in and which basin it opens (only with embed)
  tourText?: string; // 2026-12-14: tt=: what the tour says there
  dots?: string; // 2026-12-11: colour record dots by "one", "family", "genus" or "species" (2026-12-13); "auto" (2026-12-27): follows the zoom, the site's default, so named in embeds only
  dotsOnly?: string; // only this family or genus
  springs?: boolean; // 2026-12-24: springs=1: the springs, coloured by water temperature
  show?: string[]; // 2027-01-01: show=rivers,lakes: these reference layers on
  lake?: string; // 2027-01-01: lake=bl-0002: a lake picked out, with the basins that run in and lead out (lakemap.ts)
  hideLivebearers?: boolean; // 2026-12-22: the killifish map without livebearers
  fadeOthers?: boolean; // 2026-12-22: with a threatened or introduced colouring, the other dots faded
  place?: string[]; // 2026-12-12: show the records of these countries and states (pl=US-TX,US-OK)
  placeMode?: string; // "fade": other places' records faded instead of hidden (pm=fade)
  overlays?: string[]; // other maps whose records are shown on top (ov=cichlidae,dendrobatidae)
}

const LAYERS = ["basins", "records", "approved"];
const TAXON_KINDS = ["family", "genus", "species", "synonym", "common", "subspecies"];
const ID = /^[a-z0-9][a-z0-9_-]{0,47}$/i;
const SHARD = /^[a-z0-9_]+\/[0-9]{6,12}\.json$/;

function round(v: number, d: number): number {
  const f = Math.pow(10, d);
  return Math.round(v * f) / f;
}

/** 2026-12-19: a points file's address: https only, no user name or password in it, at most 1000 characters. */
export function pointsFileUrl(value: string | null | undefined): string | null {
  if (!value || value.length > 1000) return null;
  try {
    const u = new URL(value);
    return u.protocol === "https:" && !u.username && !u.password && u.hostname.includes(".") ? u.href : null;
  } catch (_err) {
    return null;
  }
}

/** 2027-01-01: the address for another map: where it looks, the background, years, places and layers stay; what named species of the
 *  map left behind goes: a list of species, the report on one, colors and filters made of its groups, and maps laid over it. A family
 *  or genus that was chosen stays: the other map shows it, or says which map has it. */
export function forOtherMap(params: URLSearchParams): URLSearchParams {
  const p = new URLSearchParams(params);
  if (p.get("report") === "species") for (const k of ["report", "level", "basin", "shard", "country", "countries"]) p.delete(k);
  for (const k of ["species", "label", "dg", "hl", "rk", "sp", "ov"]) p.delete(k);
  return p;
}

/** Query string (without "?") for a view; empty values and defaults are left out. */
export function encodeView(v: ViewState): string {
  const p: [string, string][] = [];
  const add = (k: string, val: unknown) => {
    if (val !== undefined && val !== null && val !== "") p.push([k, String(val)]);
  };
  add("dataset", v.dataset);
  if (v.river && !v.report && !v.embed) add("river", v.river);
  if (/^\d{8}$/.test(String(v.huc || ""))) add("huc", v.huc);
  if (v.report) for (const k of ["report", "level", "basin", "shard", "country", "countries", "species"]) add(k, v.report[k]);
  if (v.taxon && v.taxon.label) add("taxon", [v.taxon, ...(v.moreTaxa || [])].map((t) => `${t.kind}:${t.label}`).join(","));
  if (!v.report && v.species && v.species.length >= 2) add("species", v.species.join(","));
  if (v.groupLabel && !v.report && ((v.species && v.species.length >= 2) || (v.taxon && v.moreTaxa && v.moreTaxa.length))) add("label", v.groupLabel);
  add("points", v.pointsUrl);
  if (v.pointsUrl) add("pointsLabel", v.pointsLabel);
  if (v.hide && v.hide.length) add("hide", v.hide.join(","));
  if (v.together) add("all", "1");
  if (v.level && v.level !== "auto") add("lvl", v.level);
  add("m", v.metric);
  if (v.month !== undefined) add("mo", v.month + 1);
  if (v.lockScale) add("ms", "lock");
  else if (v.monthScale === "month" || v.monthScale === "tropical") add("ms", v.monthScale);
  add("th", v.threshold);
  if (v.seasonTotal) add("sm", "total");
  add("bg", v.background);
  add("d", v.date);
  if (v.compare) {
    add("cmp", "1");
    add("d2", v.date2);
    if (v.comparePos !== undefined && v.comparePos !== 50) add("cp", v.comparePos);
  }
  const relief = [v.hillshade ? "hs" : "", v.elevation ? "el" : ""].filter(Boolean);
  if (relief.length) add("relief", relief.join(","));
  if (v.terrain) add("t3", v.terrain);
  const opac = v.opacity;
  if (opac) {
    const parts = Object.keys(opac).map((k) => `${k}:${Math.round(opac[k] * 100)}`);
    if (parts.length) add("op", parts.join(","));
  }
  if (v.years) add("y", `${v.years[0]}-${v.years[1]}`);
  if (v.pin) add("pin", `${v.pin.level}:${v.pin.id}:${v.pin.shard}`);
  add("rf", v.records);
  if (v.spread !== undefined) add("sp", v.spread ? String(v.spread) : "all");
  if (v.risk) add("rk", v.risk);
  add("dc", v.dots);
  add("dg", v.dotsOnly);
  add("fd", v.fadeOthers ? "1" : undefined);
  add("hl", v.hideLivebearers ? "1" : undefined);
  add("springs", v.springs ? "1" : undefined);
  if (v.show && v.show.length) add("show", v.show.join(","));
  add("lake", v.lake);
  if (v.place && v.place.length) {
    add("pl", v.place.join(","));
    if (v.placeMode === "fade") add("pm", "fade");
  }
  if (v.overlays && v.overlays.length) add("ov", v.overlays.join(","));
  if (v.trace) add("tr", `${v.trace.kind}:${v.trace.level}:${v.trace.id}${v.trace.main ? `:${v.trace.main}` : ""}`);
  if (v.embed) add("embed", "1");
  if (v.embed && v.compact) add("compact", "1");
  if (v.embed && v.layerControls) add("controls", "layers");
  if (v.embed && v.caption) add("caption", v.caption);
  if (v.embed && v.tourAt) add("tb", `${round(v.tourAt[0], 4)},${round(v.tourAt[1], 4)}`);
  if (v.embed && v.tourText) add("tt", v.tourText);
  if (v.camera) {
    const c = v.camera;
    const parts = [round(c.lng, 4), round(c.lat, 4), round(c.zoom, 2)];
    if (Math.abs(c.bearing) > 0.5 || c.pitch > 0.5) parts.push(round(c.bearing, 1), round(c.pitch, 1));
    add("v", parts.join(","));
  }
  return p.map(([k, val]) => `${encodeURIComponent(k)}=${encodeURIComponent(val).replace(/%2C/g, ",").replace(/%3A/g, ":").replace(/%2F/g, "/").replace(/%3B/g, ";").replace(/%3D/g, "=")}`).join("&");
}

function bool(v: string | null): boolean {
  return v === "1" || v === "true" || v === "lock" || v === "total";
}

/** Parse and validate a page address's query string into a view; invalid pieces are dropped. */
export function parseView(search: string, today: string): ViewState {
  const p = new URLSearchParams(search);
  const v: ViewState = {};
  const dataset = p.get("dataset");
  if (dataset && ID.test(dataset)) v.dataset = dataset;
  if (bool(p.get("embed"))) v.embed = true;
  if (v.embed && bool(p.get("compact"))) v.compact = true;
  if (v.embed && String(p.get("controls") || "").split(",").includes("layers")) v.layerControls = true;
  if (v.embed) {
    const cap = String(p.get("caption") || "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
    if (cap) v.caption = cap;
    const tb = /^(-?\d{1,3}(?:\.\d+)?),(-?\d{1,2}(?:\.\d+)?)$/.exec(String(p.get("tb") || ""));
    if (tb && Math.abs(Number(tb[1])) <= 180 && Math.abs(Number(tb[2])) <= 85) v.tourAt = [Number(tb[1]), Number(tb[2])];
    const tt = String(p.get("tt") || "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 220);
    if (tt) v.tourText = tt;
  }
  const report = p.get("report");
  if (report === "basin" || report === "country" || report === "countries" || report === "species" || report === "maps") {
    const r: Record<string, string> = { report };
    for (const k of ["level", "basin", "shard", "country", "countries", "species"]) {
      const val = p.get(k);
      if (val) r[k] = val;
    }
    v.report = r;
  }
  const taxon = p.get("taxon");
  // 2026-12-13: several groups, comma-separated, when every piece is kind:label (up to 6)
  const pieces = taxon ? taxon.split(",").map((x) => x.trim()) : [];
  const groups = pieces.length > 1 && pieces.length <= 6 ? pieces.map((x) => {
    const i = x.indexOf(":");
    const kind = i > 0 ? x.slice(0, i) : "";
    const label = i > 0 ? x.slice(i + 1).trim() : "";
    return TAXON_KINDS.includes(kind) && label.length > 0 && label.length <= 120 ? { kind, label } : null;
  }) : [];
  if (groups.length > 1 && groups.every(Boolean)) {
    v.taxon = groups[0] as { kind: string; label: string };
    v.moreTaxa = groups.slice(1) as { kind: string; label: string }[];
  } else if (taxon && taxon.includes(":")) {
    const i = taxon.indexOf(":");
    const kind = taxon.slice(0, i);
    const label = taxon.slice(i + 1).trim();
    if (TAXON_KINDS.includes(kind) && label.length > 0 && label.length <= 120) v.taxon = { kind, label };
  }
  if (!v.report) {
    const spKeys = parseSpeciesKeys(p.get("species"));
    if (spKeys.length >= 2) v.species = spKeys;
    const gl = String(p.get("label") || "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
    if ((spKeys.length >= 2 || v.moreTaxa) && gl) // 2026-12-25: or several groups together, "Darters" for six genera
      v.groupLabel = gl;
  }
  const pts = pointsFileUrl(p.get("points"));
  if (pts) {
    v.pointsUrl = pts;
    const pl = String(p.get("pointsLabel") || "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
    if (pl) v.pointsLabel = pl;
  }
  const hide = p.get("hide");
  if (hide) {
    const h = hide.split(",").filter((x) => LAYERS.includes(x));
    if (h.length) v.hide = h;
  }
  if (p.get("all") === "1") v.together = true;
  const lvl = p.get("lvl");
  if (lvl && /^(auto|\d{2})$/.test(lvl)) v.level = lvl;
  const m = p.get("m");
  if (m && /^[a-z0-9_]{1,40}$/.test(m)) v.metric = m;
  const mo = Number(p.get("mo"));
  if (Number.isInteger(mo) && mo >= 1 && mo <= 12) v.month = mo - 1;
  if (p.get("ms") === "month" || p.get("ms") === "tropical") v.monthScale = String(p.get("ms"));
  else if (bool(p.get("ms"))) v.lockScale = true;
  const th = Number(p.get("th"));
  if (p.get("th") !== null && Number.isFinite(th) && th >= 0 && th <= 5000) v.threshold = Math.round(th);
  if (bool(p.get("sm"))) v.seasonTotal = true;
  const bg = p.get("bg");
  if (bg && /^[a-z0-9-]{1,30}$/.test(bg)) v.background = bg;
  const d = p.get("d");
  if (d && validImageryDate(d, today)) v.date = d;
  if (bool(p.get("cmp"))) {
    v.compare = true;
    const d2 = p.get("d2");
    if (d2 && validImageryDate(d2, today)) v.date2 = d2;
    const cp = Number(p.get("cp"));
    if (p.get("cp") !== null && Number.isFinite(cp) && cp >= 0 && cp <= 100) v.comparePos = Math.round(cp);
  }
  const relief = (p.get("relief") || "").split(",");
  if (relief.includes("hs")) v.hillshade = true;
  if (relief.includes("el")) v.elevation = true;
  const t3 = Number(p.get("t3"));
  if (p.get("t3") !== null && Number.isFinite(t3) && t3 >= 1 && t3 <= 3) v.terrain = t3;
  const op = p.get("op");
  if (op) {
    const out: Record<string, number> = {};
    for (const part of op.split(",")) {
      const [k, val] = part.split(":");
      const n = Number(val);
      if (OPACITY_LAYERS.some((l) => l.key === k) && Number.isFinite(n) && n >= 0 && n <= 100) out[k] = n / 100;
    }
    if (Object.keys(out).length) v.opacity = out;
  }
  const y = /^(\d{4})-(\d{4})$/.exec(p.get("y") || "");
  if (y) {
    const a = Number(y[1]);
    const b = Number(y[2]);
    if (a >= 1600 && b <= 2100 && a <= b) v.years = [a, b];
  }
  const pin = /^(\d{2}):(\d{6,12}):(.+)$/.exec(p.get("pin") || "");
  if (pin && SHARD.test(pin[3])) v.pin = { level: pin[1], id: pin[2], shard: pin[3] };
  const rf = p.get("rf");
  if (rf) {
    const f = decodeFilters(rf);
    const enc = encodeFilters(f);
    if (enc) v.records = enc;
  }
  const tr = /^(down|up|system):(\d{2}):(\d{6,12})(?::(\d{6,12}))?$/.exec(p.get("tr") || "");
  if (tr) v.trace = { kind: tr[1], level: tr[2], id: tr[3], main: tr[4] || "" };
  const rk = p.get("rk");
  if (rk === "intro" || rk === "all") v.risk = rk;
  const sp = p.get("sp");
  if (sp === "all") v.spread = 0;
  else if (sp && /^\d{4}$/.test(sp) && Number(sp) >= 1600 && Number(sp) <= 2100) v.spread = Number(sp);
  const dc = p.get("dc");
  if (dc === "auto" || dc === "one" || dc === "family" || dc === "genus" || dc === "species") v.dots = dc;
  const dg = (p.get("dg") || "").trim();
  if (dg && dg.length <= 80 && /^[A-Za-z][A-Za-z .-]*$/.test(dg)) v.dotsOnly = dg;
  if (p.get("fd") === "1") v.fadeOthers = true;
  if (p.get("hl") === "1") v.hideLivebearers = true;
  if (p.get("springs") === "1") v.springs = true;
  const huc = (p.get("huc") || p.get("huc8") || "").trim();
  if (/^\d{8}$/.test(huc)) v.huc = huc;
  const show = (p.get("show") || "").split(",").filter((x, i, all) => (x === "rivers" || x === "lakes") && all.indexOf(x) === i);
  if (show.length) v.show = show;
  if (/^bl-\d{4}$/.test(p.get("lake") || "")) v.lake = p.get("lake")!;
  // 2027-01-01: "country=MY" beside no report was dropped without a word; it is read as pl=MY, which the address then says
  const pl = parseCountryCodes(p.get("pl") || (p.get("report") ? "" : p.get("country") || p.get("countries")) || "");
  if (pl.length) {
    v.place = pl;
    if (p.get("pm") === "fade") v.placeMode = "fade";
  }
  const ov = (p.get("ov") || "").split(",").map((x) => x.trim()).filter((x) => ID.test(x)).slice(0, 4);
  if (ov.length) v.overlays = [...new Set(ov)];
  const cam = (p.get("v") || "").split(",").map(Number);
  if ((cam.length === 3 || cam.length === 5) && cam.every((n) => Number.isFinite(n))) {
    const [lng, lat, zoom, bearing, pitch] = cam;
    if (lng >= -360 && lng <= 360 && lat >= -85.06 && lat <= 85.06 && zoom >= 0 && zoom <= 22) {
      v.camera = { lng, lat, zoom, bearing: bearing || 0, pitch: Math.max(0, Math.min(85, pitch || 0)) };
    }
  }
  return v;
}

/** Opacity values that differ from the defaults (for the link). */
export function opacityDiff(current: Record<string, number>): Record<string, number> | undefined {
  const out: Record<string, number> = {};
  for (const l of OPACITY_LAYERS) {
    const v = current[l.key];
    if (v !== undefined && Math.abs(v - l.def) > 0.004) out[l.key] = v;
  }
  return Object.keys(out).length ? out : undefined;
}

/** True when the address carries any view setting (so the app should not reset it at start-up). */
export function hasView(v: ViewState): boolean {
  return Object.keys(v).some((k) => k !== "dataset");
}
