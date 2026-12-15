// Stage 17 part 1: read a pasted or uploaded locality list and check every row before plotting.
// Accepts delimited text (CSV, TSV, semicolon; a table copied from a web page arrives as TSV),
// bracketed lists ("Species name [Locality, 0.62N 9.35E]"), free text lines ending in a
// coordinate pair, and JSON (GeoJSON, GBIF occurrence search results, an array of records).
// Coordinates may be decimal degrees, degrees and decimal minutes, or degrees-minutes-seconds,
// with signs or N/S/E/W. A probable latitude/longitude swap is flagged, never fixed silently.
// Everything here runs in the browser; nothing is uploaded. Unit-tested in tests/localities.test.mts.

export interface LocTable {
  headers: string[];
  rows: string[][];
  format: string; // "delimited" | "bracketed" | "text" | "geojson" | "gbif" | "json"
  hasHeader: boolean;
}

export interface LocMapping {
  lat: number;
  lon: number;
  coords: number;
  species: number;
  locality: number;
  date: number;
  id: number;
  notes: number;
  // 2026-12-12: optional columns, e.g. from "Digitise a published map" (figuremap.ts) or any list that has them
  uncertainty?: number; // coordinate uncertainty in metres
  reference?: number; // the source the place comes from (a paper, a map)
  georef?: number; // how the place was found (georeferencing method)
}

export interface CoordResult {
  value: number | null;
  error: string;
  hemi: string; // N, S, E, W or ""
  decimals: number; // decimal places of the smallest unit given
  whole: boolean; // whole degrees only
  parts: number; // 1 = decimal degrees, 2 = degrees and minutes, 3 = degrees, minutes, seconds
}

export interface PairResult {
  lat: CoordResult;
  lon: CoordResult;
  ok: boolean;
}

export interface LocRow {
  n: number; // 1-based data row number
  lat: number | null;
  lon: number | null;
  species: string;
  locality: string;
  date: string;
  id: string;
  notes: string;
  status: string; // "ok" | "warn" | "rejected" | "excluded"
  problems: string[];
  swap: boolean; // swapping latitude and longitude would make the row valid
  edited: boolean;
  swapped: boolean;
  uncertainty?: number | null; // metres (2026-12-12)
  reference?: string;
  georef?: string;
}

export const FIELDS = ["lat", "lon", "coords", "species", "locality", "date", "id", "notes", "uncertainty", "reference", "georef"];
export const FIELD_LABELS: any = {
  lat: "Latitude", lon: "Longitude", coords: "Coordinates (both in one column)", species: "Species",
  locality: "Locality", date: "Date", id: "Code or ID", notes: "Notes",
  uncertainty: "Uncertainty (metres)", reference: "Source (paper, map)", georef: "How the place was found",
};

/** Coordinate uncertainty in metres from "2500", "2.5 km", "±25 km" or "500 m"; null when unreadable. */
export function parseUncertainty(raw: string): number | null {
  const s = String(raw || "").trim().toLowerCase().replace(/^±|^\+\/-|^\+-/, "").replace(",", ".").trim();
  const m = /^(\d+(?:\.\d+)?)\s*(km|kilometres|kilometers|m|metres|meters)?$/.exec(s);
  if (!m) return null;
  const v = Number(m[1]) * (m[2] && m[2].startsWith("k") ? 1000 : 1);
  return Number.isFinite(v) && v > 0 && v <= 20000000 ? Math.round(v) : null;
}

const DEG_CHARS = [0x00b0, 0x00ba, 0x02da];
const MIN_CHARS = [0x2032, 0x2019, 0x2018, 0x00b4, 0x0060, 39];
const SEC_CHARS = [0x2033, 0x201c, 0x201d, 34];

/** Upper-case, with degree/minute/second symbols and unit words turned into the markers d, m, s. */
function markSymbols(s: string): string {
  let t = String(s || "").replace(/\u00a0/g, " ").replace(/\u2212/g, "-");
  t = t.split(String.fromCharCode(39, 39)).join("\u0003");
  let out = "";
  for (const ch of t) {
    const c = ch.charCodeAt(0);
    if (DEG_CHARS.indexOf(c) >= 0) out += "\u0001";
    else if (MIN_CHARS.indexOf(c) >= 0) out += "\u0002";
    else if (SEC_CHARS.indexOf(c) >= 0) out += "\u0003";
    else out += ch;
  }
  // Lower-case unit letters after a number (12d 30m 15s, 12 deg 30 min); capitals are hemispheres.
  out = out.replace(/(\d)\s*(?:degrees?|deg|d)(?![a-z])/g, "$1\u0001")
    .replace(/(\d)\s*(?:minutes?|mins?|m)(?![a-z])/g, "$1\u0002")
    .replace(/(\d)\s*(?:seconds?|secs?|s)(?![a-z])/g, "$1\u0003");
  // A lone "s" with no degrees or minutes is a southern latitude written in lower case.
  if (out.indexOf("\u0003") >= 0 && out.indexOf("\u0001") < 0 && out.indexOf("\u0002") < 0) out = out.split("\u0003").join(" S");
  return out.toUpperCase().split("\u0001").join("d").split("\u0002").join("m").split("\u0003").join("s").trim();
}

function fail(error: string): CoordResult {
  return { value: null, error, hemi: "", decimals: 0, whole: false, parts: 0 };
}

/** One coordinate (latitude or longitude). */
export function parseCoordinate(input: string, axis: string): CoordResult {
  let t = markSymbols(input);
  if (!t) return fail("empty");
  let hemi = "";
  let m = t.match(/^([NSEWO])\s*(.*)$/);
  if (m && /\d/.test(m[2])) { hemi = m[1]; t = m[2]; }
  else {
    m = t.match(/^(.*?)\s*([NSEWO])$/);
    if (m && /\d/.test(m[1])) { hemi = m[2]; t = m[1]; }
  }
  if (hemi === "O") hemi = "W"; // oeste / ouest
  // A lone decimal comma (12,5) is a decimal point.
  if (/^[-+]?\d+,\d+$/.test(t.trim())) t = t.replace(",", ".");
  if (/[^0-9.\sdms:+-]/.test(t)) return fail("not a coordinate");
  const nums: string[] = [];
  const units: string[] = [];
  const re = /([-+]?\d+(?:\.\d+)?)\s*([dms]?)/g;
  let mm = re.exec(t);
  while (mm) { nums.push(mm[1]); units.push(mm[2]); mm = re.exec(t); }
  if (!nums.length || nums.length > 3) return fail("not a coordinate");
  if (/\d\s*-\s*\d/.test(t.replace(/^[-+]/, ""))) return fail("not a coordinate");
  // Each number's place: its unit mark if given, otherwise its position (degrees, minutes, seconds).
  const order = ["d", "m", "s"];
  const slot = units.map((u, i) => (u ? order.indexOf(u) : i));
  for (let i = 1; i < slot.length; i++) if (slot[i] <= slot[i - 1]) return fail("not a coordinate");
  if (slot[0] !== 0) return fail("degrees missing");
  const vals = nums.map((x) => Number(x));
  const neg = vals[0] < 0 || /^-/.test(nums[0]);
  const abs = [0, 0, 0];
  nums.forEach((x, i) => { abs[slot[i]] = Math.abs(Number(x)); });
  for (let i = 1; i < nums.length; i++) {
    const what = slot[i] === 1 ? "minutes" : "seconds";
    if (nums[i].startsWith("-")) return fail(what + " cannot be negative");
    if (Math.abs(vals[i]) >= 60) return fail(what + " must be under 60");
    if (i < nums.length - 1 && nums[i].indexOf(".") >= 0) return fail("only the last part may have decimals");
  }
  if (nums.length > 1 && nums[0].indexOf(".") >= 0) return fail("degrees with decimals cannot have minutes");
  let v = abs[0] + abs[1] / 60 + abs[2] / 3600;
  const last = nums[nums.length - 1];
  const decimals = last.indexOf(".") >= 0 ? last.length - last.indexOf(".") - 1 : 0;
  if (hemi === "S" || hemi === "W" || neg) v = -v;
  const res: CoordResult = { value: Math.round(v * 1e7) / 1e7, error: "", hemi, decimals, whole: nums.length === 1 && decimals === 0, parts: nums.length };
  if (axis === "lat" && (hemi === "E" || hemi === "W")) res.error = "has E/W, which belongs to longitude";
  if (axis === "lon" && (hemi === "N" || hemi === "S")) res.error = "has N/S, which belongs to latitude";
  return res;
}

function axisOf(hemi: string): string {
  return hemi === "N" || hemi === "S" ? "lat" : hemi === "E" || hemi === "W" ? "lon" : "";
}

function splitPair(t: string): string[] {
  const parts = t.split(/\s*[;/|]\s*/).filter((x) => x.trim());
  if (parts.length === 2) return parts;
  const commas = t.split(/\s*,\s*/).filter((x) => x.trim());
  if (commas.length === 2) return commas;
  if (commas.length === 4 && commas.every((x) => /^[-+]?\d+$/.test(x))) return [commas[0] + "." + commas[1], commas[2] + "." + commas[3]];
  let m = t.match(/^([NSEWO]\s*\d.*?)\s*,?\s+([NSEWO]\s*\d.*)$/);
  if (m) return [m[1], m[2]];
  m = t.match(/^(.*?\d\s*[dms]?\s*[NS])\s*,?\s*(.+)$/);
  if (m) return [m[1], m[2]];
  m = t.match(/^(.*?\d\s*[dms]?\s*[EWO])\s*,?\s*(.+)$/);
  if (m) return [m[1], m[2]];
  const tokens = t.split(/\s+/).filter((x) => x);
  if (tokens.length === 2 || tokens.length === 4 || tokens.length === 6) {
    const h = tokens.length / 2;
    return [tokens.slice(0, h).join(" "), tokens.slice(h).join(" ")];
  }
  return [];
}

/** Both coordinates from one string: "0.62N 9.35E", "-12.5, 45.2", "12d30m S 45d12m E". Latitude first unless letters say otherwise. */
export function parsePair(input: string): PairResult {
  const first = parsePairOnce(input);
  if (first.ok) return first;
  // 2026-12-14: a latitude and longitude run together, as when a web page's two-line cell is copied without its line
  // break ("N 03º 27.9077′E 10º 07.5646′"): try again with a space before the second hemisphere letter
  const spaced = String(input || "").replace(/([′’'"″\d])\s*([NSEW]\s*\d)/g, "$1 $2");
  return spaced !== input ? parsePairOnce(spaced) : first;
}

function parsePairOnce(input: string): PairResult {
  const t = markSymbols(input);
  const parts = splitPair(t);
  const none: PairResult = { lat: fail("not a coordinate pair"), lon: fail("not a coordinate pair"), ok: false };
  if (parts.length !== 2) return none;
  let a = parseCoordinate(parts[0], "");
  let b = parseCoordinate(parts[1], "");
  if (a.value === null || b.value === null) return none;
  const ax = axisOf(a.hemi);
  const bx = axisOf(b.hemi);
  let lat = a;
  let lon = b;
  if (ax === "lon" || bx === "lat") { lat = b; lon = a; }
  if (ax && ax === bx) {
    lat = { ...a, error: "both parts are " + (ax === "lat" ? "latitudes (N/S)" : "longitudes (E/W)") };
  }
  return { lat, lon, ok: !lat.error && !lon.error };
}

// --- Reading the text into a table --------------------------------------------------------

function splitDelimited(line: string, delim: string): string[] {
  if (delim !== "," && delim !== ";") return line.split(delim).map((c) => c.trim());
  const out: string[] = [];
  let cur = "";
  let q = false;
  const QUOTE = String.fromCharCode(34);
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === QUOTE && line[i + 1] === QUOTE) { cur += QUOTE; i++; }
      else if (ch === QUOTE) q = false;
      else cur += ch;
    } else if (ch === QUOTE && !cur.trim()) { q = true; cur = ""; }
    else if (ch === delim) { out.push(cur.trim()); cur = ""; }
    else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

function pickDelimiter(lines: string[]): string {
  const sample = lines.slice(0, 30);
  let best = "";
  let bestScore = 0;
  for (const d of ["\t", ";", "|", ","]) {
    const counts = sample.map((l) => splitDelimited(l, d).length);
    const n = counts[0];
    if (n < 2) continue;
    // Rows may be short (empty trailing cells left off), never longer than the first row.
    const same = counts.filter((c) => c === n).length / counts.length;
    const fits = counts.filter((c) => c >= 2 && c <= n).length / counts.length;
    const score = fits * (d === "\t" ? 1.2 : 1) * Math.min(n, 12);
    if (same >= 0.5 && fits >= 0.8 && score > bestScore) { bestScore = score; best = d; }
  }
  return best;
}

/** The longest end of a line that reads as a coordinate pair: [text before, pair text]. */
export function trailingPair(line: string): string[] {
  const words = line.trim().split(/\s+/);
  for (let i = 0; i < words.length - 1; i++) {
    const tail = words.slice(i).join(" ");
    if (!/\d/.test(words[i])&& !/^[NSEWO]$/i.test(words[i])) continue;
    if (parsePair(tail).ok) return [words.slice(0, i).join(" ").replace(/[\s,;:-]+$/, ""), tail];
  }
  return ["", ""];
}

const BRACKET = /^(.*?)\s*[[(]([^\])]*)[\])]\s*$/;

function readBracketed(lines: string[]): string[][] | null {
  const rows: string[][] = [];
  let hits = 0;
  for (const l of lines) {
    const m = l.match(BRACKET);
    if (m) {
      const [loc, pair] = trailingPair(m[2]);
      if (pair) { hits++; rows.push([m[1].trim(), loc.replace(/[\s,;:]+$/, ""), pair]); continue; }
    }
    rows.push([l.trim(), "", ""]);
  }
  return hits >= Math.max(1, Math.ceil(lines.length * 0.5)) ? rows : null;
}

function readFreeText(lines: string[]): string[][] | null {
  const rows: string[][] = [];
  let hits = 0;
  for (const l of lines) {
    const [before, pair] = trailingPair(l);
    if (pair) hits++;
    rows.push([pair ? before : l.trim(), pair]);
  }
  return hits >= Math.max(1, Math.ceil(lines.length * 0.5)) ? rows : null;
}

function cellText(v: any): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

function recordsTable(records: any[], format: string): LocTable {
  const headers: string[] = [];
  for (const r of records.slice(0, 200)) {
    for (const k of Object.keys(r || {})) if (headers.indexOf(k) < 0 && headers.length < 60) headers.push(k);
  }
  return { headers, rows: records.map((r) => headers.map((h) => cellText((r || {})[h]))), format, hasHeader: true };
}

function readJson(text: string): LocTable | null {
  let data: any = null;
  try { data = JSON.parse(text); } catch (e) { return null; }
  if (data && (data.type === "FeatureCollection" || data.type === "Feature")) {
    const feats = data.type === "Feature" ? [data] : (data.features || []);
    const recs = feats.filter((f: any) => f && f.geometry && f.geometry.type === "Point")
      .map((f: any) => ({ ...(f.properties || {}), longitude: f.geometry.coordinates[0], latitude: f.geometry.coordinates[1] }));
    return recordsTable(recs, "geojson");
  }
  if (data && Array.isArray(data.results)) return recordsTable(data.results, "gbif");
  if (Array.isArray(data) && data.length && typeof data[0] === "object") return recordsTable(data, "json");
  return null;
}

function looksLikeHeader(cells: string[]): boolean {
  const coordish = cells.filter((c) => c && parseCoordinate(c, "").value !== null).length;
  const wordy = cells.filter((c) => /[A-Za-z]{2,}/.test(c)).length;
  return coordish === 0 && wordy >= 1;
}

/** Turn pasted or uploaded text into a table. */
export function readTable(text: string): LocTable {
  const src = String(text || "").replace(/^﻿/, "");
  const trimmed = src.trim();
  if (!trimmed) return { headers: [], rows: [], format: "text", hasHeader: false };
  if (trimmed[0] === "{" || trimmed[0] === "[") {
    const j = readJson(trimmed);
    if (j) return j;
  }
  // 2026-12-14: a table copied as plain text, one cell per line, latitude and longitude on lines of their own
  if (src.indexOf("\t") < 0) {
    const stacked = stackedCells(src);
    if (stacked) return readTable(stacked);
  }
  const lines = src.split(/\r?\n/).filter((l) => l.trim());
  const delim = pickDelimiter(lines);
  if (delim) {
    let rows = lines.map((l) => splitDelimited(l, delim));
    const width = Math.max(...rows.map((r) => r.length));
    rows = rows.map((r) => r.concat(Array(width - r.length).fill("")));
    const hasHeader = looksLikeHeader(rows[0]);
    const headers = hasHeader ? rows[0].map((h, i) => h || "Column " + (i + 1)) : rows[0].map((_, i) => "Column " + (i + 1));
    const table: LocTable = { headers, rows: hasHeader ? rows.slice(1) : rows, format: "delimited", hasHeader };
    // A two-column "text, coordinates" paste split on commas is better read as free text.
    if (delim !== "," || mappingFound(table)) return table;
  }
  const br = readBracketed(lines);
  if (br) return { headers: ["Species", "Locality", "Coordinates"], rows: br, format: "bracketed", hasHeader: false };
  const ft = readFreeText(lines);
  if (ft) return { headers: ["Text", "Coordinates"], rows: ft, format: "text", hasHeader: false };
  return { headers: ["Text"], rows: lines.map((l) => [l.trim()]), format: "text", hasHeader: false };
}

/** A line holding one coordinate alone, with its hemisphere letter: "N 03º 27.9077′", "10.12 E". */
function loneCoordinate(line: string, axis: "lat" | "lon"): boolean {
  const l = line.trim();
  const letters = axis === "lat" ? "NS" : "EW";
  if (!new RegExp(`^[${letters}]\\s*\\d|\\d.*[${letters}]$`).test(l) || /[A-Za-z]{2,}/.test(l)) return false;
  const c = parseCoordinate(l, axis);
  return c.value !== null && !c.error && axisOf(c.hemi) === axis;
}

/**
 * 2026-12-14: a web table copied as plain text comes one cell per line, with a cell's own lines (two species, or a
 * latitude above its longitude) as further lines (killifishcollections.net expedition lists). Each latitude line and
 * the longitude line after it make a record's coordinates; the header names its columns. The lines before the
 * coordinates (as many as there are header columns before "Coordinates") are the record's first cells; the lines after
 * them, up to the next record, go together in one last cell. Returns the table as tab-separated text, or null when the
 * text is not laid out like that (fewer than two such records, or a line already holds a whole pair).
 */
export function stackedCells(text: string): string | null {
  const lines = String(text || "").split(/\r?\n/).map((l) => l.trim()).filter((l) => l);
  if (lines.some((l) => parsePair(l).ok && !loneCoordinate(l, "lat"))) return null;
  const pairs: number[] = []; // index of each latitude line (its longitude is the next line)
  for (let i = 0; i + 1 < lines.length; i++) {
    if (loneCoordinate(lines[i], "lat") && loneCoordinate(lines[i + 1], "lon")) { pairs.push(i); i++; }
  }
  if (pairs.length < 2) return null;
  const before = lines.slice(0, pairs[0]);
  const head = before.findIndex((l) => /\b(coord|lat\b|latitude|position|gps|location)/i.test(l) && !/\d/.test(l)); // not "Population"
  let k: number;
  let headers: string[];
  if (head >= 0 && before.slice(0, head + 1).every((l) => !/\d/.test(l))) {
    k = head; // header lines before the coordinates' name are the cells before the coordinates
    let n = head + 1;
    while (n < before.length - k && !/\d/.test(before[n])) n++; // the header's later names
    headers = before.slice(0, n);
  } else {
    k = before.length;
    headers = [...Array(k)].map((_, i) => "Column " + (i + 1)).concat(["Coordinates", "Notes"]);
  }
  const after = headers.slice(k + 1);
  const out = [[...headers.slice(0, k), headers[k] || "Coordinates", after.join(" / ") || "Notes"]];
  for (let j = 0; j < pairs.length; j++) {
    const p = pairs[j];
    const pre = lines.slice(Math.max(0, p - k), p);
    const end = j + 1 < pairs.length ? pairs[j + 1] - k : lines.length;
    const post = lines.slice(p + 2, Math.max(p + 2, end));
    out.push([...pre, `${lines[p]}; ${lines[p + 1]}`, post.join("; ")]);
  }
  return out.map((r) => r.map((c) => c.replace(/\t/g, " ")).join("\t")).join("\n");
}

function mappingFound(t: LocTable): boolean {
  const m = suggestMapping(t);
  return (m.lat >= 0 && m.lon >= 0) || m.coords >= 0;
}

/** From several tables (a pasted web page), the one whose cells hold the most coordinates. */
export function pickTable(tables: string[][][]): number {
  let best = -1;
  let bestN = 0;
  tables.forEach((t, i) => {
    let n = 0;
    for (const row of t.slice(0, 200)) for (const c of row) if (/\d/.test(c) && (parseCoordinate(c, "").value !== null || parsePair(c).ok)) n++;
    if (n > bestN) { bestN = n; best = i; }
  });
  return best;
}

/** Rows as tab-separated text (a picked web-page table goes back through readTable). */
export function tableToText(rows: string[][]): string {
  return rows.map((r) => r.map((c) => String(c).replace(/[\t\r\n]+/g, " ").trim()).join("\t")).join("\n");
}

// --- Column mapping ------------------------------------------------------------------------

const NAME_RULES: any = {
  lat: /^(lat|latitude|latitud|breite|decimallatitude|latdd|latdec|y|ycoord|lati)$|^lat/,
  lon: /^(lon|lng|long|longitude|longitud|lnge|laenge|decimallongitude|londd|x|xcoord)$|^(lon|lng)/,
  coords: /^(coordinates|coords|coordinate|latlon|latlong|latlng|position|gps|gpscoordinates|location coordinates)$/,
  species: /^(species|art|especie|espece|scientificname|speciesname|taxon|taxonname|name|binomial|scientific|acceptedscientificname|verbatimscientificname)$/,
  locality: /^(locality|location|site|place|sitename|localityname|verbatimlocality|collectionlocality|waterbody|river|population)$/, // population: killifish collection codes
  date: /^(date|eventdate|year|collected|datecollected|collectiondate|observed|observedon)$/,
  id: /^(id|code|catalognumber|catalogno|fieldnumber|fieldno|collectioncode|ref|reference|number|no|recordnumber|occurrenceid)$/,
  notes: /^(notes|note|remarks|comment|comments|occurrenceremarks)$/,
  uncertainty: /^(coordinateuncertaintyinmeters|uncertainty|uncertaintym|uncertaintymeters|uncertaintymetres|accuracy|accuracym|errorradius)$/,
  reference: /^(associatedreferences|source|citation|bibliographiccitation|literature|publishedin)$/,
  georef: /^(georeferenceprotocol|georeferencesources|georeferenceremarks|georeference|georeferencing|method)$/,
};

const BINOMIAL = /^[A-Z][a-z]+\s+(\([A-Z][a-z]+\)\s+)?[a-z-]{2,}/;

function norm(h: string): string {
  return String(h || "").toLowerCase().replace(/[^a-z]/g, "");
}

/** Suggested columns for each field (-1 = none), by header name, then by content. */
export function suggestMapping(t: LocTable, remembered?: LocMapping | null): LocMapping {
  return suggestMappingDetailed(t, remembered).mapping;
}

/** How each field's column was found: its heading's exact name, a word in its heading, its values, or the
 * visitor's own choice for a list with the same headings (remembered). */
export type MappingHow = "name" | "heading" | "content" | "remembered";

// 2026-12-14: words in a heading, in several languages, for headings the exact names miss ("Lat. (N)", "Fundort",
// "Collecting site", "Valid species name"). Matched on the lower-cased heading; checked against the values where
// a wrong guess would matter (coordinates, species).
const HEADING_WORDS: any = {
  lat: /(^|[^a-z])(lat|lats|latitude|latitud|breite|breitengrad|northing)([^a-z]|$)/,
  lon: /(^|[^a-z])(lon|long|lng|longitude|longitud|laenge|länge|längengrad|easting)([^a-z]|$)/,
  coords: /(^|[^a-z])(coord|coords|coordinates|coordenadas|koordinaten|coordonnées|gps|position|wgs ?84)([^a-z]|$)/,
  species: /(^|[^a-z])(species|espèce|espece|especie|especies|art|taxon|taxa|scientific|binomial|fish|organism)([^a-z]|$)/,
  locality: /(^|[^a-z])(locality|localities|location|site|place|fundort|fundstelle|localidad|lieu|lugar|localité|station|river|stream|creek|lake|pond|population|waterbody|drainage|collecting)([^a-z]|$)/,
  date: /(^|[^a-z])(date|datum|fecha|year|jahr|año|ano|collected|when|day)([^a-z]|$)/,
  id: /(^|[^a-z])(id|code|no|nr|number|catalog|catalogue|field|accession|voucher|specimen|sample)([^a-z]|$)/,
  notes: /(^|[^a-z])(notes?|remarks?|comments?|bemerkungen?|observaciones|observations?|habitat)([^a-z]|$)/,
  uncertainty: /(^|[^a-z])(uncertainty|accuracy|precision|error)([^a-z]|$)/,
  reference: /(^|[^a-z])(reference|references|source|citation|literature|quelle|fuente|publication)([^a-z]|$)/,
  georef: /(^|[^a-z])(georef|georeference|georeferencing|method)([^a-z]|$)/,
};
// Of two species columns, the current name rather than the name as first published or a common name
const SPECIES_PREFER = /valid|accepted|current|correct|revised|today|now/;
const SPECIES_AVOID = /original|verbatim|published|as given|common|vernacular|trade|local|english/;
// Columns of numbers that are never coordinates
const NOT_COORD = /(^|[^a-z])(alt|altitude|elev|elevation|height|depth|tiefe|höhe|hoehe|id|no|nr|number|code|year|count|n|temp|ph|m|km)([^a-z]|$)/;
const DATE_VALUE = /^(\d{4}-\d{1,2}(-\d{1,2})?|\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{1,2}\s+[A-Za-zé]{3,}\.?\s+\d{4}|[A-Za-zé]{3,}\.?\s+\d{1,2},?\s+\d{4}|(1[6-9]|20)\d{2})$/;
const CODE_VALUE = /^(?=.*\d)[A-Za-z0-9][A-Za-z0-9._\/ -]{0,24}$/;
const UNCERTAINTY_VALUE = /^[±+]?\s*\d+(\.\d+)?\s*(m|km|metres|meters|mètres)$/i;

export function suggestMappingDetailed(t: LocTable, remembered?: LocMapping | null): { mapping: LocMapping; how: Record<string, MappingHow> } {
  const m: LocMapping = { lat: -1, lon: -1, coords: -1, species: -1, locality: -1, date: -1, id: -1, notes: -1, uncertainty: -1, reference: -1, georef: -1 };
  const how: Record<string, MappingHow> = {};
  // 2026-12-14: a list with the same headings as one the visitor mapped by hand before maps the same way
  if (remembered && t.hasHeader) {
    const ok = FIELDS.every((f) => ((remembered as any)[f] ?? -1) < t.headers.length)
      && ((remembered.lat >= 0 && remembered.lon >= 0) || remembered.coords >= 0);
    if (ok) {
      for (const f of FIELDS) { (m as any)[f] = (remembered as any)[f] ?? -1; if ((m as any)[f] >= 0) how[f] = "remembered"; }
      return { mapping: m, how };
    }
  }
  const used: number[] = [];
  const take = (field: string, i: number, why: MappingHow) => { (m as any)[field] = i; used.push(i); how[field] = why; };
  const free = (i: number) => used.indexOf(i) < 0;
  const sample = t.rows.slice(0, 100);
  const valuesOf = (i: number) => sample.map((r) => String(r[i] || "").trim()).filter((v) => v);
  const share = (i: number, test: any) => {
    const vals = valuesOf(i);
    return vals.length ? vals.filter((v) => test(v)).length / vals.length : 0;
  };
  // a species name, not a place that starts like one ("Kumba road, small stream")
  const placeWords = /,\s*[a-z]|\b(road|rd|river|stream|creek|lake|near|km|bridge|village|route|forest|swamp|pond|north|south|east|west)\b/i;
  const binomialShare = (i: number) => share(i, (v: string) => BINOMIAL.test(v) && !placeWords.test(v));
  const latOk = (v: string) => { const c = parseCoordinate(v, "lat"); return c.value !== null && Math.abs(c.value) <= 90 && !c.error; };
  const lonOk = (v: string) => { const c = parseCoordinate(v, "lon"); return c.value !== null && Math.abs(c.value) <= 180 && !c.error; };
  const headed = t.headers.length && t.format !== "bracketed" && t.format !== "text";
  // 1. exact names
  if (headed) {
    for (const f of FIELDS) {
      const i = t.headers.findIndex((h, k) => free(k) && NAME_RULES[f].test(norm(h)));
      if (i >= 0) take(f, i, "name");
    }
  }
  // A column headed just "name" holds species in some lists and places in others: decide by its values.
  if (m.species >= 0 && norm(t.headers[m.species]) === "name" && valuesOf(m.species).length && binomialShare(m.species) < 0.5) {
    const i = m.species;
    m.species = -1;
    delete how.species;
    if (m.locality < 0) { m.locality = i; how.locality = "name"; }
  }
  // 2026-12-14: a "species" column that holds only the second word (USGS NAS: genus and species in their own
  // columns): take a column of whole names instead, such as scientificName
  if (m.species >= 0 && t.headers.length && binomialShare(m.species) < 0.5) {
    const better = t.headers.findIndex((h, k) => k !== m.species && /scientific|taxon|name/.test(norm(h)) && binomialShare(k) >= 0.8);
    if (better >= 0) m.species = better;
  }
  if (t.format === "bracketed") { take("species", 0, "content"); take("locality", 1, "content"); take("coords", 2, "content"); return { mapping: m, how }; }
  if (t.format === "text" && t.headers.length === 2) { take("species", 0, "content"); take("coords", 1, "content"); return { mapping: m, how }; }
  // 2. words in the headings (coordinates and species checked against their values)
  if (headed) {
    const low = t.headers.map((h) => String(h || "").toLowerCase());
    const byWord = (f: string, ok: (i: number) => boolean) => low.map((h, i) => i).filter((i) => free(i) && HEADING_WORDS[f].test(low[i]) && ok(i));
    if ((m.lat < 0 || m.lon < 0) && m.coords < 0) {
      const la = m.lat >= 0 ? [m.lat] : byWord("lat", (i) => share(i, latOk) >= 0.8);
      const lo = m.lon >= 0 ? [m.lon] : byWord("lon", (i) => share(i, lonOk) >= 0.8 && !la.includes(i));
      if (la.length && lo.length) {
        if (m.lat < 0) take("lat", la[0], "heading");
        if (m.lon < 0) take("lon", lo[0], "heading");
      } else {
        const pc = byWord("coords", (i) => share(i, (v: string) => parsePair(v).ok) >= 0.6);
        if (pc.length) take("coords", pc[0], "heading");
      }
    }
    if (m.species < 0) {
      const sp = byWord("species", (i) => binomialShare(i) >= 0.3 || share(i, (v: string) => /^[A-Z][a-z]+\s+(sp|spp|cf|aff)\b/.test(v)) >= 0.3);
      const best = sp.find((i) => SPECIES_PREFER.test(low[i])) ?? sp.find((i) => !SPECIES_AVOID.test(low[i])) ?? sp[0];
      if (best !== undefined) take("species", best, "heading");
    } else if (how.species === "name") {
      // an exact "species" name, but another species column says it holds the current names
      const alt = low.map((h, i) => i).find((i) => free(i) && HEADING_WORDS.species.test(low[i]) && SPECIES_PREFER.test(low[i]) && binomialShare(i) >= 0.3);
      if (alt !== undefined && !SPECIES_PREFER.test(low[m.species])) { used.splice(used.indexOf(m.species), 1); take("species", alt, "heading"); }
    }
    for (const f of ["date", "id", "locality", "uncertainty", "reference", "georef", "notes"]) {
      if ((m as any)[f] >= 0) continue;
      const c = byWord(f, (i) => f !== "date" || share(i, (v: string) => DATE_VALUE.test(v) || /\d{4}/.test(v)) >= 0.5);
      if (c.length) take(f, c[0], "heading");
    }
  }
  // 3. the values
  const cols = t.headers.map((_, i) => i).filter(free);
  const low = t.headers.map((h) => String(h || "").toLowerCase());
  if ((m.lat < 0 || m.lon < 0) && m.coords < 0) {
    // Two number columns first (a cell such as "48,1" is a decimal comma, not a pair), then one pair column. Whole
    // numbers (ids, altitudes, years) and columns headed as something else are not coordinates.
    const decimals = (i: number) => share(i, (v: string) => /[.,]\d|[°º'′"″]|^[NSEW]|[NSEW]$/i.test(v));
    const numeric = cols.filter((i) => !(headed && NOT_COORD.test(low[i]))
      && share(i, (v: string) => /\d/.test(v) && parseCoordinate(v, "").value !== null) >= 0.6 && decimals(i) >= 0.5);
    const latCol = m.lat >= 0 ? m.lat : numeric.find((i) => share(i, latOk) >= 0.9);
    const lonCol = m.lon >= 0 ? m.lon : (numeric.find((i) => i === (latCol ?? -2) + 1 && share(i, lonOk) >= 0.9)
      ?? numeric.find((i) => i !== latCol && share(i, lonOk) >= 0.9));
    if (latCol !== undefined && lonCol !== undefined) {
      if (m.lat < 0) take("lat", latCol, "content");
      if (m.lon < 0) take("lon", lonCol, "content");
    } else {
      const pairCol = cols.find((i) => free(i) && share(i, (v: string) => parsePair(v).ok) >= 0.6);
      if (pairCol !== undefined) { m.lat = -1; m.lon = -1; delete how.lat; delete how.lon; take("coords", pairCol, "content"); }
    }
  }
  if (m.species < 0) {
    const sp = t.headers.map((_, i) => i).filter((i) => free(i) && binomialShare(i) >= 0.5);
    const best = sp.find((i) => SPECIES_PREFER.test(low[i])) ?? sp.find((i) => !SPECIES_AVOID.test(low[i])) ?? sp[0];
    if (best !== undefined) take("species", best, "content");
  }
  const rest = () => t.headers.map((_, i) => i).filter(free);
  if (m.date < 0) {
    const d = rest().find((i) => share(i, (v: string) => DATE_VALUE.test(v)) >= 0.7);
    if (d !== undefined) take("date", d, "content");
  }
  if (m.uncertainty! < 0) {
    const u = rest().find((i) => share(i, (v: string) => UNCERTAINTY_VALUE.test(v)) >= 0.7);
    if (u !== undefined) take("uncertainty", u, "content");
  }
  if (m.id < 0) {
    // short codes with a digit, almost all different, and not dates or coordinates
    const idc = rest().find((i) => {
      const vals = valuesOf(i);
      return vals.length >= 2 && share(i, (v: string) => CODE_VALUE.test(v) && !DATE_VALUE.test(v) && parseCoordinate(v, "").value === null) >= 0.9
        && new Set(vals).size >= vals.length * 0.9;
    });
    if (idc !== undefined) take("id", idc, "content");
  }
  if (m.locality < 0) {
    // words, mostly not species names, the longest such column
    // (a species name is the whole cell: "Kumba road, small stream" is a place)
    const speciesOnly = /^[A-Z][a-z]+\s+(\([A-Z][a-z]+\)\s+)?[a-z-]{2,}(\s+[a-z-]{2,})?\.?$/;
    const loc = rest().filter((i) => share(i, (v: string) => /[A-Za-zÀ-ÿ]{3,}/.test(v) && !speciesOnly.test(v)) >= 0.7)
      .sort((a, b) => avgLen(valuesOf(b)) - avgLen(valuesOf(a)))[0];
    if (loc !== undefined) take("locality", loc, "content");
  }
  return { mapping: m, how };
}

function avgLen(vals: string[]): number {
  return vals.length ? vals.reduce((n, v) => n + v.length, 0) / vals.length : 0;
}

/** 2026-12-14: the key under which a visitor's own column choices are remembered: the list's headings. */
export function headingsKey(t: LocTable): string {
  return t.hasHeader ? t.headers.map((h) => norm(h)).join("|") : "";
}

// --- Checking rows -------------------------------------------------------------------------

function cell(row: string[], i: number): string {
  return i >= 0 ? String(row[i] || "").trim() : "";
}

function finish(r: LocRow): LocRow {
  if (r.status === "excluded") return r;
  r.status = r.lat === null || r.lon === null || r.problems.some((p) => p.startsWith("Rejected:")) ? "rejected" : r.problems.length ? "warn" : "ok";
  return r;
}

/** Check one pair of values. Problems that stop a row start with "Rejected:". */
export function checkCoords(lat: CoordResult, lon: CoordResult, r: LocRow): LocRow {
  r.problems = [];
  r.swap = false;
  r.lat = null;
  r.lon = null;
  if (lat.value === null && lon.value === null && lat.error === "empty" && lon.error === "empty") {
    r.problems.push("Rejected: no coordinates");
    return finish(r);
  }
  if (lat.value === null) r.problems.push("Rejected: latitude " + (lat.error || "missing"));
  if (lon.value === null) r.problems.push("Rejected: longitude " + (lon.error || "missing"));
  if (lat.value === null || lon.value === null) return finish(r);
  const swapOk = Math.abs(lon.value) <= 90 && Math.abs(lat.value) <= 180 && !(axisOf(lat.hemi) === "lat" || axisOf(lon.hemi) === "lon");
  if (lat.error || lon.error) {
    r.problems.push("Rejected: " + [lat.error && "latitude " + lat.error, lon.error && "longitude " + lon.error].filter((x) => x).join("; ") + "; latitude and longitude may be swapped");
    r.swap = swapOk;
    return finish(r);
  }
  if (Math.abs(lat.value) > 90) {
    r.problems.push("Rejected: latitude " + lat.value + " is beyond 90" + (swapOk ? "; latitude and longitude are probably swapped" : ""));
    r.swap = swapOk;
    return finish(r);
  }
  if (Math.abs(lon.value) > 180) {
    r.problems.push("Rejected: longitude " + lon.value + " is beyond 180");
    return finish(r);
  }
  if (lat.value === 0 && lon.value === 0) {
    r.problems.push("Rejected: 0, 0 is usually a placeholder, not a place");
    return finish(r);
  }
  r.lat = lat.value;
  r.lon = lon.value;
  if (lat.whole && lon.whole) r.problems.push("Whole degrees only: the place may be up to about 80 km off");
  else if (lat.parts === 1 && lon.parts === 1 && Math.max(lat.decimals, lon.decimals) <= 1) {
    r.problems.push("One decimal place: the place may be up to about 8 km off");
  } else if (lat.parts === 2 && lon.parts === 2 && lat.decimals === 0 && lon.decimals === 0) {
    r.problems.push("Whole minutes only: the place may be up to about 1.5 km off");
  }
  return finish(r);
}

/** Check every data row with the chosen columns. */
export function reviewRows(t: LocTable, m: LocMapping): LocRow[] {
  const out: LocRow[] = [];
  const seen: any = {};
  t.rows.forEach((row, k) => {
    const r: LocRow = {
      n: k + 1, lat: null, lon: null, species: cell(row, m.species), locality: cell(row, m.locality),
      date: cell(row, m.date), id: cell(row, m.id), notes: cell(row, m.notes),
      status: "", problems: [], swap: false, edited: false, swapped: false,
      uncertainty: parseUncertainty(cell(row, m.uncertainty ?? -1)), reference: cell(row, m.reference ?? -1), georef: cell(row, m.georef ?? -1),
    };
    let lat: CoordResult = fail("empty");
    let lon: CoordResult = fail("empty");
    if (m.lat >= 0 || m.lon >= 0) {
      lat = cell(row, m.lat) ? parseCoordinate(cell(row, m.lat), "lat") : fail("empty");
      lon = cell(row, m.lon) ? parseCoordinate(cell(row, m.lon), "lon") : fail("empty");
      if (m.lat < 0) lat = fail("column not chosen");
      if (m.lon < 0) lon = fail("column not chosen");
    } else if (m.coords >= 0 && cell(row, m.coords)) {
      const p = parsePair(cell(row, m.coords));
      lat = p.lat;
      lon = p.lon;
      if (p.lat.value === null) { lat = fail("could not be read from " + JSON.stringify(cell(row, m.coords))); lon = fail("could not be read"); }
    } else {
      lat = fail("empty");
      lon = fail("empty");
    }
    checkCoords(lat, lon, r);
    if (r.lat !== null && r.lon !== null) {
      const key = r.species.toLowerCase() + "|" + r.lat.toFixed(5) + "|" + r.lon.toFixed(5);
      if (seen[key]) { r.problems.push("Same species and place as row " + seen[key]); finish(r); }
      else seen[key] = r.n;
    }
    out.push(r);
  });
  return out;
}

/** The row with latitude and longitude exchanged (the user's correction). */
export function swapRow(r: LocRow, latText: string, lonText: string): LocRow {
  const out: LocRow = { ...r, swapped: !r.swapped };
  return checkCoords(parseCoordinate(lonText, "lat"), parseCoordinate(latText, "lon"), out);
}

/** The row with coordinates typed in by the user. */
export function editRow(r: LocRow, latText: string, lonText: string): LocRow {
  const out: LocRow = { ...r, edited: true };
  return checkCoords(latText.trim() ? parseCoordinate(latText, "lat") : fail("empty"), lonText.trim() ? parseCoordinate(lonText, "lon") : fail("empty"), out);
}

export interface LocSummary {
  total: number;
  ok: number;
  warn: number;
  rejected: number;
  excluded: number;
  swaps: number;
}

export function summarize(rows: LocRow[]): LocSummary {
  const s: LocSummary = { total: rows.length, ok: 0, warn: 0, rejected: 0, excluded: 0, swaps: 0 };
  for (const r of rows) {
    if (r.status === "ok") s.ok++;
    else if (r.status === "warn") s.warn++;
    else if (r.status === "excluded") s.excluded++;
    else s.rejected++;
    if (r.swap && r.status === "rejected") s.swaps++;
  }
  return s;
}

/** Rows that will be plotted: checked (with or without warnings) and not excluded. */
export function acceptedRows(rows: LocRow[]): LocRow[] {
  return rows.filter((r) => (r.status === "ok" || r.status === "warn") && r.lat !== null && r.lon !== null);
}

function csvCell(v: any): string {
  const s = String(v === null || v === undefined ? "" : v);
  const Q = String.fromCharCode(34);
  return /[,\n\r]/.test(s.split(Q).join(",")) ? Q + s.split(Q).join(Q + Q) + Q : s;
}

/** Rows as a tab-separated table Your localities reads back (2026-12-12: to add points from a published map to a
 *  list). Corrections made by hand are kept (the row's current coordinates); left-out and rejected rows are dropped. */
export function rowsAsTable(rows: LocRow[]): string {
  const head = ["species", "decimalLatitude", "decimalLongitude", "locality", "eventDate", "id", "coordinateUncertaintyInMeters",
    "associatedReferences", "georeferenceProtocol", "notes"];
  const clean = (v: any) => String(v === null || v === undefined ? "" : v).replace(/[\t\r\n]+/g, " ").trim();
  const lines = [head.join("\t")];
  for (const r of acceptedRows(rows)) {
    const how = [r.georef || "", r.swapped ? "latitude and longitude swapped by hand" : "", r.edited ? "coordinates edited by hand" : ""].filter(Boolean).join("; ");
    lines.push([r.species, r.lat, r.lon, r.locality, r.date, r.id, r.uncertainty ?? "", r.reference || "", how, r.notes].map(clean).join("\t"));
  }
  return lines.join("\n") + "\n";
}

/** Does any row carry an uncertainty, a source or a georeferencing method (2026-12-12)? */
export function hasSourceColumns(rows: LocRow[]): boolean {
  return rows.some((r) => (r.uncertainty !== null && r.uncertainty !== undefined) || Boolean(r.reference) || Boolean(r.georef));
}

/** The checked list as CSV (decimal degrees, WGS84), with any warnings. */
export function rowsToCsv(rows: LocRow[]): string {
  const head = ["row", "species", "decimalLatitude", "decimalLongitude", "locality", "date", "id", "notes", "checks"];
  const acc = acceptedRows(rows);
  const extra = hasSourceColumns(acc); // 2026-12-12: only lists that have them get the three columns
  if (extra) head.push("coordinateUncertaintyInMeters", "associatedReferences", "georeferenceProtocol");
  const lines = [head.join(",")];
  for (const r of acc) {
    const cells: any[] = [r.n, r.species, r.lat, r.lon, r.locality, r.date, r.id, r.notes,
      r.problems.concat(r.swapped ? ["latitude and longitude swapped by hand"] : [], r.edited ? ["coordinates edited by hand"] : []).join("; ")];
    if (extra) cells.push(r.uncertainty ?? "", r.reference || "", r.georef || "");
    lines.push(cells.map(csvCell).join(","));
  }
  return lines.join("\n") + "\n";
}

// --- Species names (Stage 17 part 2) -------------------------------------------------------

/** The name to look up: genus and epithet (and a third lower-case word), without authorship,
 *  subgenus, cf./aff. or question marks. "sp." and "spp." leave the genus alone. */
export function cleanName(raw: string): string {
  const words = String(raw || "").replace(/[?]/g, " ").replace(/\([A-Z][a-z]+\)/g, " ").trim().split(/\s+/).filter((w) => w);
  const out: string[] = [];
  for (const w of words) {
    const lw = w.toLowerCase().replace(/[.,;]+$/, "");
    if (lw === "cf" || lw === "aff" || lw === "nr" || lw === "ssp" || lw === "subsp" || lw === "var") continue;
    if (!out.length) {
      if (!/^[A-Z][a-zA-Z-]+$/.test(w)) return "";
      out.push(w[0] + w.slice(1).toLowerCase());
      continue;
    }
    if (lw === "sp" || lw === "spp" || /^sp\d*$/.test(lw)) break;
    if (!/^[a-z][a-z-]+$/.test(w.replace(/[.,;]+$/, ""))) break;
    out.push(lw);
    if (out.length === 3) break;
  }
  return out.join(" ");
}

export interface NameMatch {
  name: string; // cleaned
  status: string; // exact | synonym | common | spelling | genus | none | blank | nolist
  label: string; // the name in this map
  entry: any; // the taxon entry to select, or null
  note: string; // plain words for the panel
}

/** Match a written name against this map's taxon entries with the Stage 11 search (injected). */
export function matchName(raw: string, entries: any[], search: any): NameMatch {
  const name = cleanName(raw);
  const none: NameMatch = { name, status: name ? "none" : "blank", label: "", entry: null, note: name ? "not in this map's species list" : "no species name" };
  if (!name) return none;
  if (!entries || !entries.length) return { ...none, status: "nolist", note: "this map has no species list to match against" };
  const norm = name.toLowerCase();
  const hits = search(entries, name, 8) || [];
  const exact = hits.find((e: any) => e.norm === norm && !e.hint);
  if (exact) {
    if (exact.kind === "species") return { name, status: "exact", label: exact.label, entry: exact, note: "in this map" };
    if (exact.kind === "synonym") return { name, status: "synonym", label: exact.label, entry: exact, note: exact.detail };
    if (exact.kind === "common") return { name, status: "common", label: exact.label, entry: exact, note: exact.detail };
    return { name, status: "genus", label: exact.label, entry: exact, note: `${exact.kind} in this map` };
  }
  // A spelling suggestion, Latin ending or a name the written one begins (a cut-off epithet).
  const words = name.split(" ").length;
  const near = hits.find((e: any) => (e.kind === "species" || e.kind === "synonym") && e.norm.split(" ").length === words &&
    (e.hint || e.norm.startsWith(norm)));
  if (near && words >= 2) return { name, status: "spelling", label: near.label, entry: near, note: `${near.hint || "closest name"}: ${near.label}?` };
  const genus = name.split(" ")[0];
  if (name.includes(" ")) {
    const g = (search(entries, genus, 4) || []).find((e: any) => e.kind === "genus" && e.norm === genus.toLowerCase());
    if (g) return { name, status: "genus", label: g.label, entry: g, note: `genus ${g.label} is in this map, this species is not` };
  }
  return none;
}

export interface SpeciesGroup {
  name: string; // cleaned name, or "" for rows without one
  num: number; // 1-based key number
  color: string;
  rows: number[]; // row numbers
}

/** Number the species of the accepted rows: most points first, then by name; rows without a name last. */
export function speciesGroups(rows: LocRow[], palette: string[]): SpeciesGroup[] {
  const by: any = {};
  for (const r of acceptedRows(rows)) {
    const k = cleanName(r.species);
    (by[k] = by[k] || []).push(r.n);
  }
  const names = Object.keys(by).sort((a, b) => (a === "" ? 1 : 0) - (b === "" ? 1 : 0) || by[b].length - by[a].length || a.localeCompare(b));
  return names.map((name, i) => ({ name, num: i + 1, color: name === "" ? "#6b7280" : palette[i % palette.length], rows: by[name] }));
}
