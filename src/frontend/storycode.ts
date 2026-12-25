// 2026-12-25: visitors' own map stories (/story-maker, /story). A story is a title and a few steps: a map view (the
// site's own address settings), a heading and a few words. The whole story travels in the link, after the "#": browsers do
// not send that part to any server, so basinmap.org neither receives nor keeps it. A link is therefore a stranger's text:
// everything read from one is checked and cut to size here, and shown as plain text (never as HTML). Pure functions,
// unit-tested in tests/storycode.test.mts.

import { encodeView, parseView } from "./viewstate.ts";

export const MAX_STEPS = 20;
export const MAX_TITLE = 100;
export const MAX_AUTHOR = 80;
export const MAX_INTRO = 500;
export const MAX_HEADING = 90;
export const MAX_TEXT = 700;
export const MAX_SOURCES = 1500;
const MAX_VIEW = 4000;
const MAX_CODE = 60_000; // characters in a link
const MAX_JSON = 200_000; // the same, unpacked: a small link must not unpack into something huge
/** Links longer than this are cut or refused by some mail and chat programs. */
export const LONG_LINK = 4000;

/** Extra layers a view's address does not carry (viewsnapshot.ts names). */
export const STEP_LAYERS = ["rivers", "riverTemperature", "lakes", "huc8"] as const;

export interface StoryStep {
  heading: string;
  text: string;
  view: string; // query string without "?"; "" while the step has no map yet
  size?: [number, number]; // the map's size in pixels when the view was taken
  basin?: [number, number]; // lon, lat inside the basin whose card is open
  layers?: string[];
  off?: string[]; // species switched off in the key to the dots
  photo?: { record: string; n: number }; // a GBIF record and which of its photos
}

export interface UserStory { title: string; author: string; intro: string; sources: string; steps: StoryStep[] }

export function emptyStory(): UserStory {
  return { title: "", author: "", intro: "", sources: "", steps: [] };
}

function line(v: unknown, max: number): string {
  return typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "";
}

function block(v: unknown, max: number): string {
  return typeof v === "string"
    ? v.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, max) : "";
}

/** A view's settings, checked by the site's own reader; the colouring is always named, since an embedded map without one
 * chooses its own. Settings of the frame (embed, caption...) and reports are left out. "" when there is no place in it. */
export function cleanView(query: unknown, today: string): string {
  if (typeof query !== "string" || query.length > MAX_VIEW) return "";
  const v = parseView(query.replace(/^\?/, ""), today);
  if (!v.camera) return "";
  for (const k of ["embed", "compact", "layerControls", "caption", "tourAt", "tourText", "report"] as const) delete v[k];
  if (!v.metric) v.metric = "none";
  if (!v.dataset) v.dataset = "default";
  return encodeView(v);
}

function pair(v: unknown, lo: [number, number], hi: [number, number]): [number, number] | undefined {
  if (!Array.isArray(v) || v.length !== 2) return undefined;
  const [a, b] = v;
  return typeof a === "number" && typeof b === "number" && a >= lo[0] && a <= hi[0] && b >= lo[1] && b <= hi[1] ? [a, b] : undefined;
}

/** A GBIF record from its address or number: "https://www.gbif.org/occurrence/123", "123". */
export function recordOf(text: unknown): string {
  const t = String(text ?? "").trim();
  const m = /^(\d{1,12})$/.exec(t) || /^(?:https?:\/\/)?(?:www\.|api\.)?gbif\.org\/(?:[a-z]{2}\/)?(?:v1\/)?occurrence\/(\d{1,12})(?:[/?#].*)?$/i.exec(t);
  return m ? m[1] : "";
}

/** Any object as a story: known fields only, cut to size. null when it is no story at all. */
export function cleanStory(raw: any, today: string): UserStory | null {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.steps)) return null;
  const steps: StoryStep[] = [];
  for (const s of raw.steps.slice(0, MAX_STEPS)) {
    if (!s || typeof s !== "object") continue;
    const step: StoryStep = { heading: line(s.heading, MAX_HEADING), text: block(s.text, MAX_TEXT), view: cleanView(s.view, today) };
    if (step.view) {
      const size = pair(s.size, [50, 50], [10000, 10000]);
      if (size) step.size = [Math.round(size[0]), Math.round(size[1])];
      const basin = pair(s.basin, [-180, -90], [180, 90]);
      if (basin) step.basin = basin;
      const layers = Array.isArray(s.layers) ? STEP_LAYERS.filter((l) => s.layers.includes(l)) : [];
      if (layers.length) step.layers = layers;
      const off = Array.isArray(s.off) ? s.off.filter((k: unknown) => typeof k === "string" && /^[\w.:-]{1,40}$/.test(k)).slice(0, 80) : [];
      if (off.length) step.off = off;
    }
    const record = recordOf(s.photo?.record);
    if (record) step.photo = { record, n: Number.isInteger(s.photo.n) && s.photo.n >= 0 && s.photo.n < 50 ? s.photo.n : 0 };
    steps.push(step);
  }
  return { title: line(raw.title, MAX_TITLE), author: line(raw.author, MAX_AUTHOR), intro: block(raw.intro, MAX_INTRO), sources: block(raw.sources, MAX_SOURCES), steps };
}

// --- the story in a link ------------------------------------------------------------------------------------------

function toBase64Url(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array {
  const s = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

async function through(bytes: Uint8Array, stream: any, limit: number): Promise<Uint8Array> {
  const reader = new Blob([bytes as any]).stream().pipeThrough(stream).getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = (await reader.read()) as { done: boolean; value: Uint8Array };
    if (done) break;
    size += value.length;
    if (size > limit) { void reader.cancel().catch(() => undefined); throw new Error("too large"); }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

/** Short names in the link; the version comes first, so that a later form can be told apart. */
function pack(s: UserStory): any {
  const o: any = { v: 1, t: s.title, s: s.steps.map((x) => {
    const y: any = { h: x.heading, t: x.text, q: x.view };
    if (x.size) y.z = x.size;
    if (x.basin) y.b = x.basin;
    if (x.layers) y.l = x.layers;
    if (x.off) y.o = x.off;
    if (x.photo) y.p = x.photo.n ? [x.photo.record, x.photo.n] : [x.photo.record];
    return y;
  }) };
  if (s.author) o.a = s.author;
  if (s.intro) o.i = s.intro;
  if (s.sources) o.r = s.sources;
  return o;
}

function unpack(o: any): any {
  if (!o || o.v !== 1 || !Array.isArray(o.s)) return null;
  return { title: o.t, author: o.a, intro: o.i, sources: o.r, steps: o.s.map((y: any) => y && typeof y === "object"
    ? { heading: y.h, text: y.t, view: y.q, size: y.z, basin: y.b, layers: y.l, off: y.o, photo: Array.isArray(y.p) ? { record: y.p[0], n: y.p[1] ?? 0 } : undefined } : null) };
}

/** The part of a link after "#s=": "1" and the packed story, or "0" and the plain one in a browser that cannot pack. */
export async function encodeStory(s: UserStory): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(pack(s)));
  const C = (globalThis as any).CompressionStream;
  if (C) {
    try { return `1${toBase64Url(await through(bytes, new C("deflate-raw"), MAX_JSON))}`; } catch (_err) { /* plain, below */ }
  }
  return `0${toBase64Url(bytes)}`;
}

/** The story in a link (its "#..." part, or the code alone). null when it is missing, cut short or not a story. */
export async function decodeStory(hash: string, today: string): Promise<UserStory | null> {
  const code = String(hash || "").replace(/^#/, "").replace(/^s=/, "").trim();
  if (!/^[01][A-Za-z0-9_-]{8,}$/.test(code) || code.length > MAX_CODE) return null;
  try {
    let bytes = fromBase64Url(code.slice(1));
    if (code[0] === "1") bytes = await through(bytes, new (globalThis as any).DecompressionStream("deflate-raw"), MAX_JSON);
    return cleanStory(unpack(JSON.parse(new TextDecoder().decode(bytes))), today);
  } catch (_err) {
    return null;
  }
}

export function storyLink(origin: string, code: string): string {
  return `${origin.replace(/\/+$/, "")}/story#s=${code}`;
}

// --- a saved story file -------------------------------------------------------------------------------------------

export const FILE_KIND = "basinmap-story/1";

export function storyFile(s: UserStory): string {
  return JSON.stringify({ kind: FILE_KIND, ...s }, null, 1);
}

export function readStoryFile(text: string, today: string): UserStory | null {
  if (text.length > MAX_JSON) return null;
  try {
    const o = JSON.parse(text);
    return o && o.kind === FILE_KIND ? cleanStory(o, today) : null;
  } catch (_err) {
    return null;
  }
}

export function fileName(title: string): string {
  const t = title.normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").toLowerCase().slice(0, 50);
  return `${t || "map-story"}.basinmap-story.json`;
}

// --- playing ------------------------------------------------------------------------------------------------------

/** What a map can change without loading again: place, colouring, background, relief, years, layers on and off. */
const LIVE = new Set(["v", "m", "mo", "ms", "th", "sm", "bg", "d", "relief", "t3", "op", "lvl", "hide", "y"]);

/** Whether two steps can follow each other in one map; otherwise the second gets a new one. */
export function sameMap(a: string, b: string): boolean {
  const rest = (q: string) => {
    const p = new URLSearchParams(q);
    // the two-date slider, and the years under a colouring of first records, are set up when a map opens
    if (p.has("cmp")) return `cmp:${q}`;
    return [...p].filter(([k]) => !LIVE.has(k)).map(([k, v]) => `${k}=${v}`).sort().join("&");
  };
  return rest(a) === rest(b);
}

/** Whether the map shows what a step keeps: the same settings, and the same place but for a hair. */
export function sameScene(a: string, b: string): boolean {
  const read = (q: string) => {
    const p = new URLSearchParams(q);
    const v = (p.get("v") || "").split(",").map(Number);
    p.delete("v");
    if (p.get("m") === "none") p.delete("m");
    return { v, lvl: p.get("lvl"), rest: [...p].filter(([k]) => k !== "lvl").map(([k, x]) => `${k}=${x}`).sort().join("&") };
  };
  const x = read(a), y = read(b);
  if (x.rest !== y.rest || (x.lvl && y.lvl && x.lvl !== y.lvl)) return false;
  const px = 512 * 2 ** (x.v[2] || 0) / 360; // pixels in a degree
  return Math.abs(x.v[0] - y.v[0]) * px < 12 && Math.abs(x.v[1] - y.v[1]) * px < 12 && Math.abs(x.v[2] - y.v[2]) < 0.06
    && Math.abs((x.v[3] || 0) - (y.v[3] || 0)) < 2 && Math.abs((x.v[4] || 0) - (y.v[4] || 0)) < 2;
}

/** The fish a view shows, as GBIF can be asked for it: "genus:Tilapia" in its address. "" when it shows none. */
export function fishOf(view: string): string {
  const t = parseView(view, "").taxon;
  return t && ["species", "subspecies", "genus", "family"].includes(t.kind) ? t.label : "";
}

/** Zoom steps to add so that a map of another size shows the same area: a phone's narrow map moves out, a large one in
 * (a little: past 1 the scene would no longer be the one its author saw). */
export function zoomShift(taken: [number, number] | undefined, now: [number, number]): number {
  if (!taken || !(now[0] > 0) || !(now[1] > 0)) return 0;
  const fit = Math.log2(Math.min(now[0] / taken[0], now[1] / taken[1]));
  return Math.round(Math.max(-3, Math.min(1, fit)) * 100) / 100;
}

/** The view with its zoom moved (never below 0). */
export function shiftZoom(view: string, by: number): string {
  if (!by) return view;
  const p = view.split("&").map((x) => {
    if (!x.startsWith("v=")) return x;
    const c = x.slice(2).split(",");
    c[2] = String(Math.round(Math.max(0, Number(c[2]) + by) * 100) / 100);
    return `v=${c.join(",")}`;
  });
  return p.join("&");
}

/** The address of a step's map for the player's frame. */
export function frameUrl(view: string): string {
  return `/?${view}&embed=1&controls=layers&demo=0`;
}

/** How long Play stays on a step: its words at an easy reading pace, 6 to 30 seconds. */
export function readingMs(s: StoryStep): number {
  return Math.max(6000, Math.min(30000, 2500 + Math.round(((s.heading.length + s.text.length) / 15) * 1000)));
}

/** A step without a map, words or photo: one of a template's that was not used. */
export function isBlank(s: StoryStep): boolean {
  return !s.view && !s.heading.trim() && !s.text.trim() && !s.photo;
}

/** Why a story cannot be shared yet; [] when it can. Blank steps are no reason: they are left out. */
export function missing(s: UserStory): string[] {
  const out: string[] = [];
  if (!s.title) out.push("Give your story a title.");
  if (s.steps.every(isBlank)) out.push("Add at least one step.");
  s.steps.forEach((x, i) => {
    if (isBlank(x)) return;
    if (!x.view) out.push(`Step ${i + 1} has no map yet.`);
    if (!x.heading && !x.text) out.push(`Step ${i + 1} has no words yet.`);
  });
  return out;
}

export function escapeText(v: unknown): string {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as any)[c]);
}

/** Plain text as HTML: paragraphs and line breaks. */
export function paragraphs(text: string): string {
  return text.split(/\n{2,}/).filter((x) => x.trim()).map((x) => `<p>${escapeText(x.trim()).replace(/\n/g, "<br>")}</p>`).join("");
}

/** The sources, one per line; a web address becomes a link that shows the address itself, so nobody is led astray. */
export function sourcesHtml(text: string): string {
  const lines = text.split("\n").map((x) => x.trim()).filter(Boolean);
  if (!lines.length) return "";
  const li = lines.map((l) => {
    let html = "";
    let at = 0;
    for (const m of l.matchAll(/https?:\/\/[^\s<>"']+/g)) {
      const url = m[0].replace(/[.,;:)\]]+$/, "");
      html += escapeText(l.slice(at, m.index)) + `<a href="${escapeText(url)}" target="_blank" rel="noopener noreferrer nofollow ugc">${escapeText(url)}</a>`;
      at = m.index! + url.length;
    }
    return `<li>${html}${escapeText(l.slice(at))}</li>`;
  }).join("");
  return `<ul>${li}</ul>`;
}

/** A ready-made story to look at and change. Its facts are those of the site's own story "cons-texas". */
export const EXAMPLE: UserStory = {
  title: "Florida killifishes in Texas",
  author: "basinmap.org (an example)",
  intro: "",
  sources: "Records: GBIF\nTold after https://basinmap.org/stories/cons-texas",
  steps: [
    { heading: "At home in Florida", text: "The bluefin killifish is native to Florida and the rest of the Southeast. Each dot is a published record of one.",
      view: "dataset=default&taxon=species:Lucania goodei&m=none&v=-83.5,29.2,5.6", size: [1000, 650] },
    { heading: "Far to the west", text: "But there are dots in Texas too, hundreds of miles from the rest. How did a small freshwater fish get there?",
      view: "dataset=default&taxon=species:Lucania goodei&m=none&v=-90,29.8,5", size: [1000, 650] },
    { heading: "A wetland near Victoria", text: "It was first collected in Texas in 1998, near Victoria, in a wetland planted with water plants from a Florida nursery. The plants are the likely way it came.",
      view: "dataset=default&taxon=species:Lucania goodei&m=none&v=-96.96,28.66,8", size: [1000, 650] },
    { heading: "Now it spreads", text: "By 2011 it was in Buffalo Bayou in Houston. A fish does not have to cross a border to be introduced.",
      view: "dataset=default&taxon=species:Lucania goodei&m=none&v=-95.4,29.75,8", size: [1000, 650] },
  ],
};
