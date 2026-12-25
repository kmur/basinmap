// 2026-12-25: the collecting sites of a paper: every pair of coordinates in its text, with the words that name the place.
// Read from the text only, so a map without coordinates in words gives nothing. Used by the list window (checklistpanel.ts),
// which hands them to "Your localities". Pure functions, unit-tested in tests/papersites.test.mts.
import { MAX_TEXT, PAGE } from "./checklist.ts";
import { parseCoordinate } from "./localities.ts";

export interface PaperSite {
  lat: number;
  lon: number;
  written: string; // the coordinates as printed
  code: string; // "T2", "14": the site's number in a table
  name: string; // the words before the coordinates, else those after; "" when there are none
  page: number; // 0: pasted text
  text: string; // the words around it, word for word
  metres: number; // how finely the coordinates are written: one unit of their last digit, in metres
  count: number; // times printed
}

export const MAX_SITES = 500;

const N = "\\d{1,2}(?:[.,]\\d+)?";
const DMS = `\\d{1,3}(?:[.,]\\d+)?\\s*°\\s*(?:${N}\\s*'?\\s*(?:${N}\\s*(?:"|''|')?\\s*)?)?`; // 25°35'17.04", 25°35.2', 25.58°
const PLAIN = "\\d{1,3}[.,]\\d{2,8}\\s*"; // 25.588 (with a letter after or before it)
const side = (letter: string, word: string) => {
  const h = `(?:[${letter}](?![A-Za-z])|${word}\\b)`;
  return `(?:${h}\\s*(?:${DMS}|${PLAIN})|(?:${DMS}|${PLAIN})${h})`;
};
const LAT = side("NS", "(?:[Nn]orth|[Ss]outh)"), LON = side("EWO", "(?:[Ee]ast|[Ww]est)");
const GAP = "\\s*(?:[,;:/|–-]|and\\b|y\\b|et\\b|und\\b)?\\s*(?:(?:[Ll]at|[Ll]on)[a-z]*\\.?\\s*[:=]?\\s*)?";
const LETTERED = new RegExp(`(?<![\\d.,°])(?:(${LAT})${GAP}(${LON})|(${LON})${GAP}(${LAT}))`, "g");
// signed decimals carry no letter, so they count only close after a word that says what they are
const SIGNED = /(?<![\w./°-])([-+]?\d{1,2}\.\d{3,8})\s*°?(\s*[,;/]\s*|\s+)([-+]?\d{1,3}\.\d{3,8})(?![\d.]*\d|\w)/g;
const SAYS_SO = /\b(?:lat(?:itude?|\.)?|long?(?:itude?|\.)|lng|coord[a-z]*|gps|wgs ?-?84|decimal degrees)\b/i;

/** The same text, letter for letter in place, with every kind of degree, minute and second sign made plain. */
const plainSigns = (s: string): string => s.replace(/[◦⁰º˚]/g, "°").replace(/[’‘´`′ʹ]/g, "'").replace(/[″“”ʺ]/g, '"').replace(/[−‒]/g, "-").replace(/\u00a0/g, " ");

const letters = (s: string): number => (s.match(/\p{L}/gu) || []).length;

/** One axis as parseCoordinate reads it: "53°40 west" -> "53°40W". */
const oneAxis = (s: string): string => s.replace(/\s+/g, " ").replace(/(\d),(\d)/g, "$1.$2").replace(/([Nn]orth|[Ss]outh|[Ee]ast|[Ww]est)/, (w) => w[0].toUpperCase()).trim();

function metresOf(c: { parts: number; decimals: number }): number {
  return Math.max(10, Math.round([111000, 1850, 31][c.parts - 1] / 10 ** c.decimals));
}

/** A place's words: numbers of a table row and joining words cut from the ends. */
function tidy(s: string): string {
  return s.replace(/\s+/g, " ").replace(/^(?:[\s\d.,;:()\-–/|]|(?:[a-z]|and|in|from)\b(?= ))+/u, "").replace(/(?:[\s,;:(\-–/|]|\b(?:at|in|the|coordinates?|coord|located|lat|long|GPS|datum|approx|ca|about|and)\b\.?|[\d.,]+(?: ?m(?: a\.?s\.?l\.?)?)?(?= *$))+$/iu, "").trim();
}

function placeOf(before: string, after: string, atStart: boolean): { code: string; name: string } {
  const code = !atStart ? "" : /^\s*([A-Z]{0,4}[-–]?\d{1,4}[a-z]?)(?=[\s.):]|$)/.exec(before)?.[1] || "";
  const rest = code ? before.slice(before.indexOf(code) + code.length) : before;
  const said = rest.split(/(?<=[\p{Ll})]{3}\.)\s+(?=\p{Lu})/u).map(tidy).filter((x) => letters(x) >= 3);
  let name = said[said.length - 1] || "";
  if (!name) {
    const next = tidy(after.split(/(?<=[\p{Ll})]{3}\.)\s*(?=\p{Lu}|\p{Ll}\b)/u)[0].replace(/^[\s\d.,;:()\-–/|]+/, ""));
    if (code && letters(next) >= 3) name = next; // a table with the place after its coordinates
  }
  if (name.length > 110) { // a sentence: its last words
    const cut = name.slice(-110);
    name = `…${cut.slice(cut.search(/[\s,(]/) + 1)}`;
  }
  return { code, name };
}

/** Every pair of coordinates in the text, in order; the same place printed twice is one site. Whole degrees are too rough. */
export function findSites(text: string): PaperSite[] {
  const raw = String(text || "").slice(0, MAX_TEXT), t = plainSigns(raw);
  const hits: { from: number; to: number; lat: string; lon: string }[] = [];
  for (const m of t.matchAll(LETTERED)) hits.push({ from: m.index!, to: m.index! + m[0].length, lat: m[1] || m[4], lon: m[2] || m[3] });
  for (const m of t.matchAll(SIGNED)) {
    if (!/[,;/]/.test(m[2]) && !/-/.test(m[1] + m[3])) continue;
    if (SAYS_SO.test(t.slice(Math.max(0, m.index! - 400), m.index!))) hits.push({ from: m.index!, to: m.index! + m[0].length, lat: m[1], lon: m[3] });
  }
  hits.sort((a, b) => a.from - b.from);
  const out = new Map<string, PaperSite>();
  let page = 0, seen = 0, prev = 0;
  let row = { code: "", name: "", part: "" }; // "T3 a 25°27'S ... Andrada River. b 25°29'S": the parts of one site in a table
  for (const [i, h] of hits.entries()) {
    const lat = parseCoordinate(oneAxis(h.lat), "lat"), lon = parseCoordinate(oneAxis(h.lon), "lon");
    if (lat.value === null || lon.value === null || lat.error || lon.error || Math.abs(lat.value) > 90 || Math.abs(lon.value) > 180) continue;
    if ((lat.whole && lon.whole) || (!lat.value && !lon.value)) continue;
    for (let p = raw.indexOf(PAGE, seen); p >= 0 && p < h.from; p = raw.indexOf(PAGE, seen)) { page++; seen = p + 1; }
    const key = `${lat.value.toFixed(5)},${lon.value.toFixed(5)}`, had = out.get(key);
    const from = Math.max(prev, raw.lastIndexOf("\n", h.from - 1) + 1, raw.lastIndexOf(PAGE, h.from - 1) + 1);
    const ends = [raw.indexOf("\n", h.to), raw.indexOf(PAGE, h.to), hits[i + 1]?.from ?? -1].filter((x) => x >= h.to);
    const to = ends.length ? Math.min(...ends) : raw.length;
    const prevEnd = prev;
    prev = h.to;
    if (had) { had.count++; continue; }
    if (out.size >= MAX_SITES) break;
    const place = placeOf(raw.slice(from, h.from), raw.slice(h.to, to), prevEnd <= raw.lastIndexOf("\n", h.from - 1) + 1);
    const part = /(?:^|[^\p{L}])([a-h])\s*$/u.exec(raw.slice(from, h.from))?.[1] || "";
    if (part && row.code && part.charCodeAt(0) === row.part.charCodeAt(0) + 1 && !place.code) { place.code = `${row.code}${part}`; place.name = row.name; row.part = part; }
    else if (part === "a" && place.code) { row = { ...place, part }; place.code += part; } else row = { code: "", name: "", part: "" };
    const a = Math.max(from, h.from - 160), b = Math.min(to, h.to + 90);
    out.set(key, { lat: lat.value, lon: lon.value, written: raw.slice(h.from, h.to).replace(/\s+/g, " ").trim(), ...place, page,
      text: `${a > from ? "…" : ""}${raw.slice(a, b).replace(/\s+/g, " ").trim()}${b < to ? "…" : ""}`, metres: Math.max(metresOf(lat), metresOf(lon)), count: 1 });
  }
  return [...out.values()];
}

/** The sites as the table that "Your localities" reads. */
export function sitesTable(sites: PaperSite[], source: string): string {
  const cell = (s: any) => String(s ?? "").replace(/[\t\r\n]+/g, " ").trim();
  return [["Code", "Locality", "Latitude", "Longitude", "Uncertainty (m)", "Reference", "Notes"], ...sites.map((s) => [s.code, s.name, s.lat, s.lon, s.metres, source,
    `${s.page ? `p. ${s.page}: ` : ""}${s.text}`])].map((r) => r.map(cell).join("\t")).join("\n");
}

/** The basins the sites lie in, the one with the most sites first. */
export function sitesByBasin<T extends { id: string }>(of: (T | null)[]): { basin: T; sites: number }[] {
  const out = new Map<string, { basin: T; sites: number }>();
  for (const b of of) if (b) { const had = out.get(b.id); if (had) had.sites++; else out.set(b.id, { basin: b, sites: 1 }); }
  return [...out.values()].sort((a, b) => b.sites - a.sites);
}
