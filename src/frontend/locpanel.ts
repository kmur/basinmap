// Stage 17 part 1: the "Your localities" panel. Paste a list (or a table copied from a web page),
// open a CSV/TSV/text/JSON file, choose the columns, then review every row: accepted, accepted
// with a warning, or rejected, with swap / edit / leave-out corrections. Points stay in the
// browser; nothing is uploaded. Parsing and checks live in localities.ts (unit-tested).
import { assignLevel, assignmentSummary } from "./basinassign.ts";
import { buildDwca, zipStore } from "./dwca.ts";
import { sensitiveBadgeHtml, sensitiveText } from "./sensitive.ts";
import { localitiesTable, parseProject, printableHtml, projectJson, tableCsv } from "./locexport.ts";
import { openFigureWorkspace } from "./figurepanel.ts";
import { readXlsx } from "./xlsx.ts"; // 2026-12-14: Excel workbooks
import { KEY_PALETTE, LETTER_FONT, normalizeAlias, searchTaxa } from "./explore.ts";
import {
  FIELDS, FIELD_LABELS, acceptedRows, cleanName, matchName, speciesGroups, editRow, parsePair, pickTable, rowsAsTable,
  readTable, reviewRows, suggestMapping, suggestMappingDetailed, headingsKey, summarize, swapRow, tableToText,
} from "./localities.ts";

const MAX_ROWS_SHOWN = 300;
const MAX_FILE_BYTES = 20 * 1024 * 1024;

const FORMAT_NAMES: any = {
  delimited: "a table", bracketed: "a list with places in brackets", text: "lines of text",
  geojson: "GeoJSON points", gbif: "occurrence search results (GBIF, USGS NAS and others)", json: "JSON records",
};

// Interfaces from localities.ts are not imported (the build strips types, not imports), hence "any".
interface LocState {
  table: any;
  mapping: any;
  rows: any[];
  saved: any; // row number -> the row as it was before "Leave out"
  fixes: any; // row number -> {lat, lon, swapped, edited}: the user's corrections, kept when columns change
  onlyProblems: boolean;
  editing: number;
  listeners: any[];
  // Stage 17 part 2: map, basins and names
  groups: any[]; // species groups of the accepted rows (number, colour, rows)
  matches: any; // cleaned name -> NameMatch
  assign: any; // row number -> {levelKey: basin properties or null}
  near: any; // row number -> {props, km}: nearest primary-level basin of a point outside every polygon (hint only)
  assignGen: number;
  assignNote: string;
  assigning: boolean;
  showOnMap: boolean;
  size: string; // s | m | l
  text: string; // the full text last read (a large file is shortened in the text box)
  shown: string; // what was put in the text box for it
  suggest: any; // 2026-12-11: row number -> {loading, list, error} places suggested from GBIF locality text
}

// 2026-12-14: how each column was found (heading, values, or the visitor's own earlier choice), and the visitor's
// own choices, kept in this browser by the list's headings so the next list from the same source maps itself
let columnHow: Record<string, string> = {};
const COLUMN_MEMORY = "bm.locColumns";
function rememberedColumns(key: string): any {
  if (!key) return null;
  try { return (JSON.parse(localStorage.getItem(COLUMN_MEMORY) || "{}") || {})[key] || null; } catch (_err) { return null; }
}
function rememberColumns(key: string, mapping: any): void {
  if (!key) return;
  try {
    const all = JSON.parse(localStorage.getItem(COLUMN_MEMORY) || "{}") || {};
    delete all[key];
    all[key] = mapping;
    const keys = Object.keys(all);
    for (const k of keys.slice(0, Math.max(0, keys.length - 40))) delete all[k]; // the 40 most recent lists
    localStorage.setItem(COLUMN_MEMORY, JSON.stringify(all));
  } catch (_err) { /* storage off: nothing remembered */ }
}

const st: LocState = { table: null, mapping: null, rows: [], saved: {}, fixes: {}, onlyProblems: false, editing: -1, listeners: [],
  groups: [], matches: {}, assign: {}, near: {}, assignGen: 0, assignNote: "", assigning: false, showOnMap: true, size: "m", text: "", shown: "", suggest: {} };
// The map and data access, given by app.ts once the map exists (connectLocalities).
let ctx: any = null;
const SIZES: any = { s: 4.5, m: 6.5, l: 9 };
let dwcTouched = false; // the user chose the coordinate rounding themselves
const NEAR_KM = 10; // "nearest basin" hint for points just off a coast or on a small island

function el(id: string): any {
  return document.getElementById(id);
}

function esc(raw: any): string {
  return String(raw === null || raw === undefined ? "" : raw)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .split(String.fromCharCode(34)).join("&quot;");
}

/** The rows that will be plotted (checked and not left out). */
export function getAcceptedLocalities(): any[] {
  return acceptedRows(st.rows);
}

/** Called with the accepted rows whenever the list changes (part 2 plots them). */
export function onLocalitiesChange(fn: any): void {
  st.listeners.push(fn);
}

function changed(): void {
  refreshDerived();
  const rows = acceptedRows(st.rows);
  for (const fn of st.listeners) {
    try { fn(rows); } catch (e) { console.warn("localities listener failed", e); }
  }
}

function rawTexts(n: number): string[] {
  const t = st.table;
  const m = st.mapping;
  if (!t || !m) return ["", ""];
  const row = t.rows[n - 1] || [];
  if (m.lat >= 0 || m.lon >= 0) return [String(row[m.lat] || ""), String(row[m.lon] || "")];
  const p = parsePair(String(row[m.coords] || ""));
  return [p.lat.value === null ? "" : String(p.lat.value), p.lon.value === null ? "" : String(p.lon.value)];
}

/** A row that has locality text but no usable coordinates (a GBIF place can be suggested for it). */
function needsPlace(r: any): boolean {
  return r.status === "rejected" && Boolean(r.locality && String(r.locality).trim()) && (r.lat === null || r.lon === null)
    && Boolean(ctx && ctx.hasLocalityIndex && ctx.hasLocalityIndex());
}

function placeNote(r: any): string {
  const p = r.placed;
  return p ? `place from the GBIF locality “${p.text}”${p.gbifID ? ` (GBIF record ${p.gbifID})` : ""}, chosen by you; approximate` : "";
}

/** Greatest distance between any two places, in km (haversine). */
function spreadKm(places: any[]): number {
  let max = 0;
  const rad = Math.PI / 180;
  for (let i = 0; i < places.length; i++) {
    for (let j = i + 1; j < places.length; j++) {
      const a = places[i];
      const b = places[j];
      const h = Math.sin((b.lat - a.lat) * rad / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lon - a.lon) * rad / 2) ** 2;
      max = Math.max(max, 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h))));
    }
  }
  return max;
}

function suggestionRow(r: any): string {
  const s = st.suggest[r.n];
  if (!s) return "";
  let inner = "";
  if (s.loading) inner = `<p class="muted-note">Looking for “${esc(String(r.locality).slice(0, 80))}” in the locality text of this map's GBIF records…</p>`;
  else if (s.error) inner = `<p class="muted-note">The locality index could not be read. Try again.</p>`;
  else if (!s.list.length) inner = `<p class="muted-note">No GBIF record on this map has locality text like “${esc(String(r.locality).slice(0, 80))}”. Enter coordinates with Edit, or leave the row out.</p>`;
  else {
    const spread = spreadKm(s.list.map((x: any) => x.place));
    inner = `<p class="muted-note">Places from GBIF records with similar locality text. Nothing is placed until you choose one; the choice is noted in exports as approximate.</p>
      ${spread > 25 ? `<p class="loc-bad">These places are up to ${Math.round(spread).toLocaleString("en-US")} km apart: the same name is used in more than one place. Check which one your record means.</p>` : ""}
      <ul class="loc-suggest-list">${s.list.map((x: any, i: number) => {
        const p = x.place;
        const tags = [x.sameSpecies ? "same species recorded here" : x.sameGenus ? "same genus recorded here" : "", x.all ? "" : "not every word matches"].filter(Boolean);
        const names = p.species.slice(0, 3).map((k: any) => (ctx.speciesName ? ctx.speciesName(k) : "")).filter(Boolean);
        return `<li><button type="button" class="btn btn-small" data-use="${r.n}:${i}">Use</button>
          <span><strong>${esc(p.text)}</strong> <span class="muted-note">${esc(p.country)} · ${p.lat.toFixed(4)}, ${p.lon.toFixed(4)} · ${p.records} record${p.records === 1 ? "" : "s"}${names.length ? ` · <em>${esc(names.join(", "))}</em>` : ""}${tags.length ? ` · ${esc(tags.join("; "))}` : ""}</span>
          ${p.gbifID ? `<a class="muted-note" href="https://www.gbif.org/occurrence/${esc(p.gbifID)}" target="_blank" rel="noopener noreferrer">record</a>` : ""}</span></li>`;
      }).join("")}</ul>`;
  }
  return `<tr class="loc-suggest"><td></td><td colspan="7">${inner}<button type="button" class="btn btn-small btn-ghost" data-unsuggest="${r.n}">Close</button></td></tr>`;
}

function speciesKeysFor(r: any): any {
  const entries = ctx && ctx.entries ? ctx.entries() : [];
  const m = r.species ? matchName(r.species, entries, searchTaxa) : null;
  const e = m && m.entry ? m.entry : null;
  const key = e && e.kind !== "genus" && e.kind !== "family" && Array.isArray(e.speciesKeys) && e.speciesKeys.length ? e.speciesKeys[0] : null;
  const genus = e ? String(e.label || "").split(" ")[0] : String(r.species || "").split(" ")[0];
  const g = genus ? entries.find((x: any) => x.kind === "genus" && x.label === genus) : null;
  return { key, genusKeys: g ? new Set((g.speciesKeys || []).map((k: any) => String(k))) : null };
}

async function findPlace(n: number): Promise<void> {
  const r = st.rows.find((x: any) => x.n === n);
  if (!r || !ctx || !ctx.suggestPlaces) return;
  st.suggest[n] = { loading: true, list: [] };
  render();
  const { key, genusKeys } = speciesKeysFor(r);
  try {
    const list = await ctx.suggestPlaces(String(r.locality), key, genusKeys);
    st.suggest[n] = { loading: false, list: list || [] };
  } catch (_e) {
    st.suggest[n] = { loading: false, list: [], error: true };
  }
  render();
}

async function findAllPlaces(): Promise<void> {
  const todo = st.rows.filter((r: any) => needsPlace(r)).slice(0, 200);
  for (const r of todo) await findPlace(r.n);
}

function render(): void {
  const body = el("loc-body");
  if (!body) return;
  const t = st.table;
  const mapSec = el("loc-mapping");
  const revSec = el("loc-review");
  if (!t || !st.mapping) {
    mapSec.classList.add("hidden");
    revSec.classList.add("hidden");
    return;
  }
  mapSec.classList.remove("hidden");
  revSec.classList.remove("hidden");
  const m: any = st.mapping;
  const opts = (sel: number) => ['<option value="-1">(none)</option>']
    .concat(t.headers.map((h: string, i: number) => `<option value="${i}"${i === sel ? " selected" : ""}>${esc(h)}</option>`)).join("");
  const sample = (i: number) => (i >= 0 ? t.rows.slice(0, 3).map((r: string[]) => r[i]).filter((v: string) => v).join(" · ") : "");
  el("loc-format").textContent = `Read as ${FORMAT_NAMES[t.format] || "text"}${t.hasHeader ? " with a header row" : ""}: ${t.rows.length.toLocaleString("en-US")} row${t.rows.length === 1 ? "" : "s"}. Check the columns below.`;
  el("loc-columns").innerHTML = FIELDS.map((f) => `
    <label class="loc-col"><span>${esc(FIELD_LABELS[f])}</span>
      <select data-field="${f}">${opts(m[f])}</select>
      ${m[f] >= 0 && columnHow[f] === "content" ? `<small class="loc-guess">guessed from the values: check it</small>` : ""}
      ${m[f] >= 0 && columnHow[f] === "remembered" ? `<small class="muted-note">as you chose before</small>` : ""}
      <small class="muted-note">${esc(sample(m[f]).slice(0, 80))}</small>
    </label>`).join("");
  const s = summarize(st.rows);
  const parts = [`<strong>${(s.ok + s.warn).toLocaleString("en-US")}</strong> of ${s.total.toLocaleString("en-US")} rows ready`];
  if (s.warn) parts.push(`${s.warn} with a warning`);
  if (s.rejected) parts.push(`<span class="loc-bad">${s.rejected} rejected</span>`);
  if (s.excluded) parts.push(`${s.excluded} left out`);
  const placeless = st.rows.filter((r: any) => needsPlace(r)).length;
  el("loc-summary").innerHTML = parts.join(" · ") +
    (s.swaps ? `<br><span class="loc-bad">${s.swaps} row${s.swaps === 1 ? " looks" : "s look"} as if latitude and longitude were swapped.</span> Check them and use Swap: nothing is changed without you.` : "") +
    (placeless ? `<br>${placeless} row${placeless === 1 ? " has" : "s have"} a locality but no coordinates. <button type="button" class="btn btn-small btn-ghost" id="loc-find-all">Suggest places from GBIF records</button>` : "");
  const shown = st.rows.filter((r: any) => !st.onlyProblems || r.status !== "ok");
  const rowsHtml = shown.slice(0, MAX_ROWS_SHOWN).map((r: any) => {
    const icon = r.status === "ok" ? "✓" : r.status === "warn" ? "!" : r.status === "excluded" ? "–" : "✗";
    const editing = st.editing === r.n;
    const raw = rawTexts(r.n);
    const coords = editing
      ? `<td colspan="2"><input class="loc-edit" data-edit-lat="${r.n}" value="${esc(r.lat === null ? raw[0] : r.lat)}" aria-label="Latitude for row ${r.n}" />
         <input class="loc-edit" data-edit-lon="${r.n}" value="${esc(r.lon === null ? raw[1] : r.lon)}" aria-label="Longitude for row ${r.n}" /></td>`
      : `<td>${esc(r.lat === null ? raw[0] : r.lat)}</td><td>${esc(r.lon === null ? raw[1] : r.lon)}</td>`;
    const actions: string[] = [];
    if (editing) actions.push(`<button type="button" class="btn btn-small" data-save="${r.n}">Save</button>`, `<button type="button" class="btn btn-small btn-ghost" data-cancel="${r.n}">Cancel</button>`);
    else {
      if (needsPlace(r)) actions.push(`<button type="button" class="btn btn-small btn-primary" data-find="${r.n}">Find place</button>`);
      if (r.swap || r.swapped) actions.push(`<button type="button" class="btn btn-small${r.swap ? " btn-primary" : " btn-ghost"}" data-swap="${r.n}">${r.swapped ? "Undo swap" : "Swap"}</button>`);
      actions.push(`<button type="button" class="btn btn-small btn-ghost" data-edit="${r.n}">Edit</button>`);
      actions.push(`<button type="button" class="btn btn-small btn-ghost" data-toggle="${r.n}">${r.status === "excluded" ? "Include" : "Leave out"}</button>`);
    }
    const notes = r.problems.map((p: string) => esc(p.replace(/^Rejected: /, ""))).concat(r.swapped ? ["swapped by you"] : [],
      r.placed ? [esc(placeNote(r))] : r.edited ? ["edited by you"] : []);
    return `<tr class="loc-row loc-${r.status}">
      <td>${r.n}</td><td class="loc-icon" title="${esc(r.status)}">${icon}</td>
      <td>${esc(r.species) || '<span class="muted-note">—</span>'}${r.locality ? `<br><small class="muted-note">${esc(r.locality.slice(0, 80))}</small>` : ""}</td>
      ${coords}<td>${basinCell(r)}</td><td>${notes.join("; ")}</td><td class="loc-actions">${actions.join(" ")}</td></tr>${suggestionRow(r)}`;
  }).join("");
  el("loc-table").innerHTML = `<thead><tr><th>Row</th><th></th><th>Species</th><th>Latitude</th><th>Longitude</th><th>Basin</th><th>Check</th><th></th></tr></thead><tbody>${rowsHtml}</tbody>`;
  el("loc-more").textContent = shown.length > MAX_ROWS_SHOWN ? `Showing the first ${MAX_ROWS_SHOWN} of ${shown.length.toLocaleString("en-US")} rows. Every row is kept.` : "";
  el("loc-download").disabled = !(s.ok + s.warn);
  el("loc-print").disabled = !(s.ok + s.warn);
  el("loc-save").disabled = !st.table;
  renderMapSection();
}

function review(excluded?: number[]): void {
  if (!st.table || !st.mapping) { st.rows = []; render(); changed(); return; }
  const left = new Set(excluded || st.rows.filter((r: any) => r.status === "excluded").map((r: any) => r.n));
  st.saved = {};
  st.rows = reviewRows(st.table, st.mapping).map((r0: any) => {
    const fx = st.fixes[r0.n];
    const r = fx ? { ...editRow(r0, fx.lat, fx.lon), edited: fx.edited, swapped: fx.swapped, ...(fx.placed ? { placed: fx.placed } : {}) } : r0;
    if (!left.has(r.n)) return r;
    st.saved[r.n] = r;
    return { ...r, status: "excluded" };
  });
  st.editing = -1;
  render();
  changed();
}

function load(text: string): void {
  const status = el("loc-status");
  const project = parseProject(text);
  if (project) { loadProject(project); return; }
  st.text = text;
  st.table = readTable(text);
  st.rows = [];
  st.saved = {};
  st.fixes = {};
  if (!st.table.rows.length) {
    st.mapping = null;
    status.textContent = "Nothing to read: paste a list or open a file.";
    render();
    changed();
    return;
  }
  const found = suggestMappingDetailed(st.table, rememberedColumns(headingsKey(st.table)));
  st.mapping = found.mapping;
  columnHow = found.how;
  const m = st.mapping;
  status.textContent = (m.lat < 0 || m.lon < 0) && m.coords < 0
    ? "No coordinate columns were recognised: choose them below."
    : Object.values(columnHow).includes("remembered")
      ? "Columns as you chose them before for a list with these headings."
      : Object.values(columnHow).includes("content") ? "Some columns were recognised from their values: check the ones marked below." : "";
  review();
}

function setRow(n: number, r: any): void {
  if (r.edited || r.swapped || r.placed) st.fixes[n] = { lat: String(r.lat === null ? "" : r.lat), lon: String(r.lon === null ? "" : r.lon), edited: r.edited, swapped: r.swapped,
    ...(r.placed ? { placed: r.placed } : {}) };
  else delete st.fixes[n];
  st.rows = st.rows.map((x: any) => (x.n === n ? r : x));
  st.editing = -1;
  render();
  changed();
}

function onTableClick(ev: any): void {
  const b = ev.target && ev.target.closest ? ev.target.closest("button") : null;
  if (!b) return;
  const d = b.dataset;
  const find = (v: string) => st.rows.find((r: any) => r.n === Number(v));
  if (b.id === "loc-find-all") {
    void findAllPlaces();
    return;
  }
  if (d.find) {
    void findPlace(Number(d.find));
    return;
  }
  if (d.unsuggest) {
    delete st.suggest[Number(d.unsuggest)];
    render();
    return;
  }
  if (d.use) {
    const [nText, iText] = String(d.use).split(":");
    const r = find(nText);
    const s = st.suggest[Number(nText)];
    const x = s && s.list ? s.list[Number(iText)] : null;
    if (!r || !x) return;
    const p = x.place;
    const placed = { text: String(p.text).slice(0, 160), gbifID: Number(p.gbifID) || 0, country: String(p.country || "").slice(0, 2) };
    delete st.suggest[r.n];
    setRow(r.n, { ...editRow({ ...r, swapped: false }, String(p.lat), String(p.lon)), edited: false, placed });
    return;
  }
  if (d.swap) {
    const r = find(d.swap);
    if (!r) return;
    const raw = rawTexts(r.n);
    // Swap the values as they stand (typed, already swapped, or as read); a second swap undoes it.
    setRow(r.n, swapRow(r, r.lat !== null ? String(r.lat) : raw[0], r.lon !== null ? String(r.lon) : raw[1]));
  } else if (d.edit) {
    st.editing = Number(d.edit);
    render();
    const inp = document.querySelector(`[data-edit-lat="${d.edit}"]`) as any;
    if (inp) inp.focus();
  } else if (d.cancel) {
    st.editing = -1;
    render();
  } else if (d.save) {
    const r = find(d.save);
    const lat = document.querySelector(`[data-edit-lat="${d.save}"]`) as any;
    const lon = document.querySelector(`[data-edit-lon="${d.save}"]`) as any;
    if (r && lat && lon) setRow(r.n, editRow({ ...r, swapped: false, placed: undefined }, String(lat.value), String(lon.value)));
  } else if (d.toggle) {
    const r = find(d.toggle);
    if (!r) return;
    if (r.status === "excluded") {
      const back = st.saved[r.n];
      delete st.saved[r.n];
      if (back) setRow(r.n, back);
    } else {
      st.saved[r.n] = r;
      setRow(r.n, { ...r, status: "excluded" });
    }
  }
}

/** A table copied from a web page: keep the table that holds the coordinates. */
/** 2026-12-14: an Excel workbook: the sheet with the most coordinates, as text, then read like any list. */
async function openWorkbook(f: any): Promise<void> {
  const status = el("loc-status");
  status.textContent = `Reading ${f.name}…`;
  try {
    const sheets = await readXlsx(await f.arrayBuffer());
    const filled = sheets.filter((s) => s.rows.length);
    if (!filled.length) { status.textContent = `${f.name}: the workbook has no rows.`; return; }
    const i = Math.max(0, pickTable(filled.map((s) => s.rows)));
    const text = tableToText(filled[i].rows);
    showText(text);
    load(text);
    if (!status.textContent || /^Reading/.test(status.textContent)) status.textContent = "";
    status.textContent = `Opened ${f.name}${filled.length > 1 ? `, sheet "${filled[i].name}" (of ${filled.length})` : ""}. ` + status.textContent;
  } catch (err: any) {
    status.textContent = typeof (globalThis as any).DecompressionStream === "undefined"
      ? "This browser cannot open Excel files: save the sheet as CSV and open that, or update the browser."
      : `${f.name} could not be read (${String(err && err.message || err)}). Save it as CSV and open that instead.`;
  }
}

/** 2026-12-14: a pasted table cell's text with its own lines kept apart ("; "): a latitude above its longitude, or
 * two species, would otherwise run together ("N 03º 27.9077′E 10º 07.5646′"). */
function cellLines(cell: any): string {
  const c = cell.cloneNode(true);
  c.querySelectorAll("br").forEach((b: any) => b.replaceWith("\n"));
  c.querySelectorAll("p,div,li").forEach((b: any) => b.append("\n"));
  return String(c.textContent || "").split("\n").map((l: string) => l.trim()).filter((l: string) => l).join("; ");
}

function onPaste(ev: any): void {
  const html = ev.clipboardData && ev.clipboardData.getData ? ev.clipboardData.getData("text/html") : "";
  if (!html || html.indexOf("<table") < 0) return;
  let doc: any = null;
  try { doc = new DOMParser().parseFromString(html, "text/html"); } catch (e) { return; }
  const tables: string[][][] = Array.from(doc.querySelectorAll("table")).map((tb: any) =>
    Array.from(tb.querySelectorAll("tr")).map((tr: any) =>
      Array.from(tr.querySelectorAll("th,td")).map((c: any) => cellLines(c))));
  const i = pickTable(tables);
  if (i < 0) return;
  ev.preventDefault();
  const text = tableToText(tables[i]);
  el("loc-text").value = text;
  load(text);
  if (tables.length > 1) el("loc-status").textContent = `The page had ${tables.length} tables; kept the one with coordinates (table ${i + 1}).`;
}

/** Put a text in the box, shortened when large; "Read list" then reads the full text unless it was edited. */
function showText(text: string): void {
  st.shown = text.length > 200000 ? text.slice(0, 200000) + "\n…" : text;
  el("loc-text").value = st.shown;
}

/** A saved project: the list, its columns, corrections and left-out rows come back as they were. */
function loadProject(p: any): void {
  st.text = p.text;
  showText(p.text);
  st.table = readTable(p.text);
  st.rows = [];
  st.saved = {};
  st.fixes = p.fixes || {};
  st.size = p.size;
  st.showOnMap = p.showOnMap;
  el("loc-size").value = p.size;
  el("loc-show").checked = p.showOnMap;
  const width = st.table.headers.length;
  const m = p.mapping;
  const valid = m && FIELDS.every((f: string) => m[f] < width) && ((m.lat >= 0 && m.lon >= 0) || m.coords >= 0);
  st.mapping = valid ? m : suggestMapping(st.table);
  const here = ctx && ctx.datasetId ? ctx.datasetId() : "";
  el("loc-status").textContent = `Opened your saved list${p.saved ? " from " + p.saved.slice(0, 10) : ""}.` +
    (p.dataset && here && p.dataset !== here ? " It was saved on another map; basins and names are now from this one." : "");
  review(p.excluded || []);
}

function saveProject(): void {
  const excluded = st.rows.filter((r: any) => r.status === "excluded").map((r: any) => r.n);
  const json = projectJson({ text: st.text, mapping: st.mapping, fixes: st.fixes, excluded, size: st.size, showOnMap: st.showOnMap,
    dataset: ctx && ctx.datasetId ? ctx.datasetId() : "", saved: new Date().toISOString() });
  saveFile(new Blob([json], { type: "application/json" }), `basinmap-localities-${new Date().toISOString().slice(0, 10)}.json`);
}

function saveFile(blob: Blob, name: string): void {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

function exportTable(): any {
  const levels = ctx && ctx.levels ? ctx.levels() || [] : [];
  return localitiesTable(acceptedRows(st.rows), st.groups, st.matches, st.assign, levels, cleanName, st.near);
}

/** The key of the user's points for the exported map image (empty when they are hidden). */
export function localitiesLegend(): any[] {
  if (!st.showOnMap) return [];
  return st.groups.map((g: any) => ({ num: g.num, color: g.color, name: g.name || "no species name", count: g.rows.length }));
}

/** A printable page: open the tab at once (pop-up blockers allow that), fill it after capturing the map. */
async function openPrintable(): Promise<void> {
  const w = window.open("", "_blank");
  if (!w) { el("loc-status").textContent = "Your browser blocked the new tab. Allow pop-ups for basinmap.org and try again."; return; }
  w.document.write('<!DOCTYPE html><title>Preparing…</title><p style="font-family:sans-serif;padding:2rem">Preparing your list…</p>');
  if (ctx && ctx.map && st.showOnMap) zoomToPoints();
  let image = "";
  try { image = ctx && ctx.captureMap ? await ctx.captureMap() : ""; } catch (e) { image = ""; }
  if (w.closed) return;
  const lvl = primaryLevel();
  const html = printableHtml({
    title: "Your localities", mapTitle: ctx && ctx.mapTitle ? ctx.mapTitle() : "this map", version: ctx && ctx.version ? ctx.version() : "",
    generated: new Date().toISOString(), mapImage: image, groups: st.groups, matches: st.matches, table: exportTable(),
    primaryKey: lvl ? lvl.key : "", levelLabel: levelName(lvl), summary: st.assignNote,
    sources: ctx && ctx.sources ? ctx.sources() : [],
  });
  w.document.open();
  w.document.write(html);
  w.document.close();
  const b = w.document.getElementById("pl-print");
  if (b) b.addEventListener("click", () => w.print());
}

/** Stage 17 part 4: the Darwin Core Archive of the ready rows, made and downloaded here. */
function downloadDwca(): void {
  const status = el("dwc-status");
  const creator = String(el("dwc-creator").value || "").trim();
  if (!creator) { status.textContent = "Add your name or organisation: GBIF needs a creator for the dataset."; el("dwc-creator").focus(); return; }
  const rows = acceptedRows(st.rows);
  if (!rows.length) { status.textContent = "There are no ready rows to publish."; return; }
  if (st.assigning) { status.textContent = "Still finding basins; try again in a moment."; return; }
  const now = new Date();
  const b = buildDwca(rows, st.assign, st.matches, cleanName, {
    title: String(el("dwc-title").value || "").trim() || "Occurrences checked with basinmap.org",
    creator, email: String(el("dwc-email").value || "").trim(), license: String(el("dwc-license").value || "cc-by"),
    basisOfRecord: String(el("dwc-basis").value || "HumanObservation"), idPrefix: String(el("dwc-prefix").value || ""),
    generalise: Number(el("dwc-generalise").value || 0), description: String(el("dwc-desc").value || "").trim(),
    mapTitle: ctx && ctx.mapTitle ? ctx.mapTitle() : "basinmap.org", version: ctx && ctx.version ? ctx.version() : "",
    created: now.toISOString(),
  });
  if (!b.included) { status.textContent = "None of the ready rows has a species name, and GBIF needs one for every record."; return; }
  const zip = zipStore([["occurrence.txt", b.occurrence], ["meta.xml", b.meta], ["eml.xml", b.eml]], now);
  saveFile(new Blob([zip as BlobPart], { type: "application/zip" }), `dwca-${now.toISOString().slice(0, 10)}.zip`);
  status.textContent = `Saved ${b.included} record${b.included === 1 ? "" : "s"}` +
    (b.skipped ? `; ${b.skipped} row${b.skipped === 1 ? "" : "s"} without a species name left out` : "") +
    ". Check it with GBIF's data validator (gbif.org/tools/data-validator) before publishing.";
}

function download(): void {
  const csv = tableCsv(exportTable());
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `basinmap-localities-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

function open(): void {
  // Sit under the header, whose height changes when it wraps (as app.ts does for its drawers).
  const header = document.querySelector(".top-bar");
  if (header) document.documentElement.style.setProperty("--header-bottom", `${Math.round(header.getBoundingClientRect().bottom)}px`);
  el("loc-drawer").classList.remove("hidden");
  el("btn-localities").setAttribute("aria-expanded", "true");
  const ta = el("loc-text");
  if (ta && !st.table) ta.focus();
}

// 2026-12-12: points placed from a published map arrive as a table and replace the list (Undo placing restores it).
let beforeFigure: { text: string; mapping: any; fixes: any; excluded: number[] } | null = null;

/** A Digitise species name against the open map: for a synonym or common name, the label offered is the accepted
 * species name (2026-12-13). Common names are matched whole, as written. */
function figureNameCheck(name: string): { status: string; label: string; note: string } {
  const entries: any[] = ctx && ctx.entries ? ctx.entries() || [] : [];
  const accepted = (e: any) => {
    const k = e && Array.isArray(e.speciesKeys) ? e.speciesKeys[0] : null;
    const sp = k == null ? null : entries.find((x: any) => x.kind === "species" && Array.isArray(x.speciesKeys) && x.speciesKeys[0] === k);
    return sp ? String(sp.label) : String((e && e.label) || "");
  };
  const norm = normalizeAlias(name);
  const common = entries.find((e: any) => e.kind === "common" && e.norm === norm);
  if (common) return { status: "common", label: accepted(common), note: String(common.detail || "") };
  const m = matchName(name, entries, searchTaxa);
  if ((m.status === "synonym" || m.status === "common" || m.status === "spelling") && m.entry) return { status: m.status, label: accepted(m.entry), note: m.note };
  return { status: m.status, label: m.label, note: m.note };
}

/** The list's checked rows (with the user's corrections) and those of another table, as one table. */
function withMine(more: string): string {
  if (!st.rows.length) return more;
  const t = readTable(more);
  return rowsAsTable(st.rows) + rowsAsTable(reviewRows(t, suggestMapping(t))).split("\n").slice(1).join("\n");
}

/** 2026-12-25: puts the collecting sites of a paper (a table with coordinates) on the map, after the list that is there. */
export function addToLocalities(table: string, label: string): void {
  const had = st.rows.length;
  const text = withMine(table);
  showText(text);
  load(text);
  open();
  el("loc-status").textContent = `${label}${had ? `, added after the ${had} row${had === 1 ? "" : "s"} you had` : ""}. The names of the places are the words beside the coordinates: check them.`;
  const basis = el("dwc-basis");
  if (basis) basis.value = "MaterialCitation"; // points taken from a publication
  if (!st.showOnMap) el("loc-show").click();
  if (window.innerWidth <= 700) close(); // on a phone the panel would cover the map; Tools, "Your localities" has the list
  zoomToPoints();
}

function openFigure(): void {
  openFigureWorkspace({
    map: () => (ctx ? ctx.map : null),
    checkName: figureNameCheck, // 2026-12-13
    listSize: () => st.rows.length,
    place: (figText: string, label: string, add: boolean) => {
      const replaced = st.rows.length;
      const text = add ? withMine(figText) : figText;
      if (!beforeFigure) {
        beforeFigure = { text: st.text, mapping: st.mapping ? { ...st.mapping } : null, fixes: { ...st.fixes },
          excluded: st.rows.filter((r: any) => r.status === "excluded").map((r: any) => r.n) };
      }
      showText(text);
      load(text);
      open();
      el("loc-status").textContent = `${label}. Each point carries the citation, how it was placed and its uncertainty.`;
      const basis = el("dwc-basis");
      if (basis) basis.value = "MaterialCitation"; // points taken from a publication
      return { replaced };
    },
    undoPlace: () => {
      const b = beforeFigure;
      beforeFigure = null;
      if (!b || !b.text) { el("loc-clear").click(); return; }
      showText(b.text);
      st.text = b.text;
      st.table = readTable(b.text);
      st.fixes = b.fixes;
      st.mapping = b.mapping || suggestMapping(st.table);
      review(b.excluded);
      el("loc-status").textContent = "Your list is back as it was before placing.";
    },
  });
}

function close(): void {
  el("loc-drawer").classList.add("hidden");
  el("btn-localities").setAttribute("aria-expanded", "false");
}

export function initLocalities(): void {
  const btn = el("btn-localities");
  const drawer = el("loc-drawer");
  if (!btn || !drawer) return;
  btn.addEventListener("click", () => (drawer.classList.contains("hidden") ? open() : close()));
  el("loc-close").addEventListener("click", close);
  el("loc-read").addEventListener("click", () => {
    const box = String(el("loc-text").value || "");
    // A shortened large file that was not edited: read the whole file again, not the shortened text.
    load(st.shown && box === st.shown && st.text ? st.text : box);
  });
  el("loc-text").addEventListener("paste", onPaste);
  el("loc-clear").addEventListener("click", () => {
    el("loc-text").value = "";
    el("loc-file").value = "";
    el("loc-status").textContent = "";
    st.table = null;
    st.mapping = null;
    st.rows = [];
    st.saved = {};
    st.fixes = {};
    st.text = "";
    st.shown = "";
    render();
    changed();
  });
  el("loc-file").addEventListener("change", () => {
    const f = el("loc-file").files && el("loc-file").files[0];
    if (!f) return;
    if (f.size > MAX_FILE_BYTES) { el("loc-status").textContent = "That file is over 20 MB; split it into smaller lists."; return; }
    // 2026-12-14: Excel workbooks (.xlsx): every sheet read, the one with coordinates kept
    if (/\.xlsx$/i.test(f.name) || f.type === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet") { void openWorkbook(f); return; }
    if (/\.(xls|ods|numbers)$/i.test(f.name)) {
      el("loc-status").textContent = `${f.name}: this kind of spreadsheet cannot be read here. Save it as Excel (.xlsx) or CSV and open that.`;
      return;
    }
    const r = new FileReader();
    r.onload = () => {
      const text = String(r.result || "");
      showText(text);
      el("loc-status").textContent = `Opened ${f.name}.`;
      load(text);
    };
    r.onerror = () => { el("loc-status").textContent = "The file could not be read."; };
    r.readAsText(f);
  });
  el("loc-columns").addEventListener("change", (ev: any) => {
    const f = ev.target && ev.target.dataset ? ev.target.dataset.field : "";
    if (!f || !st.mapping) return;
    const v = Number(ev.target.value);
    const m: any = st.mapping;
    // One column per field; choosing the combined column clears separate latitude/longitude and back.
    for (const k of FIELDS) if (k !== f && m[k] === v && v >= 0) m[k] = -1;
    m[f] = v;
    if (f === "coords" && v >= 0) { m.lat = -1; m.lon = -1; }
    if ((f === "lat" || f === "lon") && v >= 0) m.coords = -1;
    columnHow[f] = "yours";
    if (st.table) rememberColumns(headingsKey(st.table), { ...m }); // 2026-12-14
    review();
  });
  el("loc-only-problems").addEventListener("change", () => { st.onlyProblems = Boolean(el("loc-only-problems").checked); render(); });
  el("loc-table").addEventListener("click", onTableClick);
  el("loc-summary").addEventListener("click", onTableClick); // 2026-12-11: "Suggest places" sits in the summary
  el("loc-table").addEventListener("keydown", (ev: any) => {
    if (ev.key === "Enter" && ev.target && ev.target.classList && ev.target.classList.contains("loc-edit")) {
      ev.preventDefault();
      const n = ev.target.dataset.editLat || ev.target.dataset.editLon;
      const save = document.querySelector(`[data-save="${n}"]`) as any;
      if (save) save.click();
    } else if (ev.key === "Escape" && st.editing >= 0) { ev.stopPropagation(); st.editing = -1; render(); }
  });
  el("loc-download").addEventListener("click", download);
  el("loc-figure")?.addEventListener("click", openFigure); // 2026-12-12: Digitise a published map (figurepanel.ts)
  el("loc-save").addEventListener("click", saveProject);
  el("dwc-go").addEventListener("click", downloadDwca);
  el("dwc-generalise").addEventListener("change", () => { dwcTouched = true; });
  el("loc-print").addEventListener("click", () => { void openPrintable(); });
  initMapControls();
  render();
}

// --- Stage 17 part 2: the points on the map, their basins and their names -------------------

function primaryLevel(): any {
  const levels = ctx && ctx.levels ? ctx.levels() || [] : [];
  return levels.find((l: any) => l.primary) || levels[0] || null;
}

function levelName(l: any): string {
  return l ? `level ${l.level}` : "basin";
}

function basinCell(r: any): string {
  if (r.status !== "ok" && r.status !== "warn") return "";
  const lvl = primaryLevel();
  if (!lvl) return "";
  const a = st.assign[r.n];
  if (!a || !(lvl.key in a)) return st.assigning ? '<span class="muted-note">…</span>' : "";
  const b = a[lvl.key];
  if (!b) {
    const nb = st.near[r.n];
    return '<span class="loc-bad" title="Outside every basin polygon of this map: at sea, on a coast or outside its area">outside</span>' +
      (nb ? `<br><small class="muted-note" title="Not assigned: the nearest basin edge in this map, for coastal and island points">nearest ${esc(nb.props.hybas_id)}, ${fmtKm(nb.km)}</small>` : "");
  }
  return `${esc(b.basin_name || "")}<br><small class="muted-note">${esc(b.hybas_id)}</small>`;
}

function fmtKm(km: number): string {
  return km < 1 ? `${Math.max(10, Math.round(km * 100) * 10)} m` : `${km.toFixed(1)} km`;
}

function refreshDerived(): void {
  st.groups = speciesGroups(st.rows, KEY_PALETTE);
  const entries = ctx && ctx.entries ? ctx.entries() || [] : [];
  st.matches = {};
  for (const g of st.groups) if (g.name) st.matches[g.name] = matchName(g.name, entries, searchTaxa);
  updateMap();
  scheduleAssign();
}

let assignTimer: any = null;
function scheduleAssign(): void {
  if (assignTimer) clearTimeout(assignTimer);
  assignTimer = setTimeout(() => { void runAssign(); }, 300);
}

async function runAssign(): Promise<void> {
  const gen = ++st.assignGen;
  const rows = acceptedRows(st.rows);
  const levels = ctx && ctx.levels ? ctx.levels() || [] : [];
  if (!rows.length || !levels.length || !ctx.tile) {
    st.assign = {};
    st.assignNote = rows.length && !levels.length ? "Basins can be assigned once the map's data has loaded." : "";
    st.assigning = false;
    render();
    return;
  }
  st.assigning = true;
  st.assignNote = `Finding the basin of ${rows.length.toLocaleString("en-US")} point${rows.length === 1 ? "" : "s"}…`;
  renderMapSection();
  const pts = rows.map((r: any) => [r.lon, r.lat]);
  const result: any = {};
  for (const r of rows) result[r.n] = {};
  const near: any[] = [];
  for (const lvl of levels) {
    const hits = await assignLevel(pts, lvl.pmtiles || [], (part: any) => Math.min(Number(part.max_zoom ?? lvl.maxZoom ?? 10), 12),
      lvl.sourceLayer || "basins", (pi: number, z: number, x: number, y: number) => ctx.tile(lvl.key, pi, z, x, y),
      lvl.primary ? NEAR_KM : 0, lvl.primary ? near : undefined);
    if (gen !== st.assignGen) return; // the list changed meanwhile
    hits.forEach((h: any, i: number) => { result[rows[i].n][lvl.key] = h; });
  }
  st.assign = result;
  st.near = {};
  near.forEach((v: any, i: number) => { if (v) st.near[rows[i].n] = v; });
  st.assigning = false;
  const lvl = primaryLevel();
  st.assignNote = assignmentSummary(rows.map((r: any) => result[r.n][lvl.key]), levelName(lvl));
  render();
  updateMap();
}

function featureCollection(): any {
  const byRow: any = {};
  for (const g of st.groups) for (const n of g.rows) byRow[n] = g;
  const lvl = primaryLevel();
  return {
    type: "FeatureCollection",
    features: acceptedRows(st.rows).map((r: any) => {
      const g = byRow[r.n] || { num: 0, color: "#6b7280" };
      const b = lvl && st.assign[r.n] ? st.assign[r.n][lvl.key] : null;
      return {
        type: "Feature", geometry: { type: "Point", coordinates: [r.lon, r.lat] },
        properties: { n: r.n, num: g.name ? String(g.num || "") : String(r.id || "").length <= 4 ? String(r.id || "") : "", color: g.color, species: r.species, locality: r.locality, basin: b ? b.hybas_id : "" },
      };
    }),
  };
}

function ensureLayers(): boolean {
  const map = ctx && ctx.map;
  if (!map || !map.getStyle || !map.getStyle()) return false;
  // Labels get their own copy of the data: if the label font cannot load, the dots still draw.
  if (!map.getSource("user-loc")) map.addSource("user-loc", { type: "geojson", data: featureCollection() });
  if (!map.getSource("user-loc-labels")) map.addSource("user-loc-labels", { type: "geojson", data: featureCollection() });
  if (!map.getLayer("user-loc-circle")) {
    map.addLayer({
      id: "user-loc-circle", type: "circle", source: "user-loc",
      paint: { "circle-color": ["get", "color"], "circle-radius": SIZES[st.size], "circle-stroke-color": "#111827", "circle-stroke-width": 2 },
    });
  }
  if (!map.getLayer("user-loc-label")) {
    map.addLayer({
      id: "user-loc-label", type: "symbol", source: "user-loc-labels",
      layout: { "text-field": ["get", "num"], "text-font": LETTER_FONT, "text-size": 10, "text-allow-overlap": true, "text-ignore-placement": true },
      paint: { "text-color": "#ffffff" },
    });
  }
  return true;
}

function updateMap(): void {
  if (!ensureLayers()) return;
  const map = ctx.map;
  const data = featureCollection();
  for (const id of ["user-loc", "user-loc-labels"]) {
    const src = map.getSource(id);
    if (src && src.setData) src.setData(data);
  }
  const vis = st.showOnMap ? "visible" : "none";
  for (const id of ["user-loc-circle", "user-loc-label"]) if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", vis);
  if (map.getLayer("user-loc-circle")) map.setPaintProperty("user-loc-circle", "circle-radius", SIZES[st.size] || SIZES.m);
  if (map.getLayer("user-loc-label")) map.setLayoutProperty("user-loc-label", "text-size", st.size === "s" ? 0 : st.size === "l" ? 12 : 10);
}

function zoomToPoints(): void {
  const rows = acceptedRows(st.rows);
  if (!rows.length || !ctx || !ctx.map) return;
  let w = 180, s = 90, e = -180, n = -90;
  for (const r of rows) {
    const lon = Number(r.lon);
    const lat = Number(r.lat);
    w = Math.min(w, lon); e = Math.max(e, lon); s = Math.min(s, lat); n = Math.max(n, lat);
  }
  // Keep the points clear of this panel, which covers the right of the map.
  const drawer = el("loc-drawer");
  const canvas = ctx.map.getCanvas().getBoundingClientRect();
  let right = 60;
  if (drawer && !drawer.classList.contains("hidden")) {
    const overlap = canvas.right - drawer.getBoundingClientRect().left;
    if (overlap > 0 && canvas.width - overlap - 40 > 160) right = Math.round(overlap) + 40;
  }
  const padding = { top: 60, bottom: 60, left: 60, right };
  if (w === e && s === n) ctx.map.easeTo({ center: [w, s], zoom: 9, padding });
  else ctx.map.fitBounds([[w, s], [e, n]], { padding, maxZoom: 9 });
}

/** Stage 18: the sensitive entry of a species group, through its name match (not for genus-only matches). */
function groupSensitive(g: any): any {
  const m = g && g.name ? st.matches[g.name] : null;
  if (!m || !m.entry || m.status === "genus" || !ctx || !ctx.sensitive) return null;
  return ctx.sensitive((m.entry.speciesKeys || [])[0]);
}

/** Round coordinates by default in the archive when the list holds sensitive species (unless the user chose). */
function updateDwcSensitivity(): void {
  const note = el("dwc-sens");
  if (!note) return;
  const sens = st.groups.filter((g: any) => groupSensitive(g));
  if (!sens.length) { note.textContent = ""; return; }
  note.textContent = `${sens.length} species in your list ${sens.length === 1 ? "is" : "are"} sensitive (` +
    sens.slice(0, 4).map((g: any) => `${g.name}: ${sensitiveText(groupSensitive(g)).replace(/^Sensitive: /, "")}`).join("; ") +
    (sens.length > 4 ? "; …" : "") + "). Coordinates are rounded to 0.1° by default; change it above if your publisher handles sensitive locations.";
  if (!dwcTouched) el("dwc-generalise").value = "0.1";
}

function matchHtml(m: any): string {
  if (!m) return '<span class="muted-note">no species name</span>';
  const cls = m.status === "exact" || m.status === "synonym" || m.status === "common" ? "loc-match-ok" : m.status === "none" ? "loc-match-none" : "loc-match-near";
  return `<span class="${cls}">${esc(m.note)}</span>`;
}

function renderMapSection(): void {
  const sec = el("loc-onmap");
  if (!sec) return;
  const rows = acceptedRows(st.rows);
  sec.classList.toggle("hidden", !rows.length);
  if (!rows.length) return;
  el("loc-assign").textContent = st.assignNote;
  el("loc-key").innerHTML = st.groups.map((g: any) => {
    const m = g.name ? st.matches[g.name] : null;
    const show = m && m.entry ? `<button type="button" class="btn btn-small btn-ghost" data-show-taxon="${esc(g.name)}" title="Select ${esc(m.label)} in this map to compare with its GBIF records">Show GBIF records</button>` : "";
    return `<li><span class="loc-num" style="background:${esc(g.color)}">${g.num}</span>
      <span class="loc-key-name">${g.name ? `<em>${esc(g.name)}</em>` : '<span class="muted-note">no species name</span>'} <span class="muted">${g.rows.length}</span> ${sensitiveBadgeHtml(groupSensitive(g), esc)}<br>${g.name ? matchHtml(m) : ""}</span> ${show}</li>`;
  }).join("");
  updateDwcSensitivity();
  const noMap = !(ctx && ctx.map);
  el("loc-nomap").classList.toggle("hidden", !noMap);
}

function popupHtml(n: number): string {
  const r = st.rows.find((x: any) => x.n === n);
  if (!r) return "";
  const g = st.groups.find((x: any) => x.rows.indexOf(n) >= 0);
  const levels = ctx && ctx.levels ? ctx.levels() || [] : [];
  const a = st.assign[n] || {};
  const basins = levels.map((l: any) => {
    const b = a[l.key];
    if (b === undefined) return "";
    if (!b) {
      const nb = l.primary ? st.near[n] : null;
      return `<div>Level ${l.level}: <span class="loc-bad">outside every basin</span>${nb ? ` <span class="muted">(nearest ${esc(nb.props.hybas_id)}, ${fmtKm(nb.km)})</span>` : ""}</div>`;
    }
    return `<div>Level ${l.level}: ${esc(b.basin_name || "")} <span class="muted">${esc(b.hybas_id)}</span>
      <button type="button" class="btn btn-small btn-ghost" data-open-basin="${esc(l.key)}">Open basin</button></div>`;
  }).join("");
  return `<div class="loc-popup"><strong>${g ? g.num + ". " : ""}${r.species ? `<em>${esc(r.species)}</em>` : "No species name"}</strong>
    ${r.locality ? `<div>${esc(r.locality)}</div>` : ""}
    <div class="muted">${r.lat}, ${r.lon} · your row ${r.n}${r.date ? " · " + esc(r.date) : ""}</div>${basins}</div>`;
}

/** Called by app.ts once the map exists. */
export function connectLocalities(c: any): void {
  ctx = c;
  const map = ctx.map;
  if (map) {
    const ready = () => { updateMap(); };
    if (map.isStyleLoaded && map.isStyleLoaded()) ready();
    else map.once("load", ready);
    map.on("click", "user-loc-circle", (e: any) => {
      if (e.originalEvent) e.originalEvent.bmConsumed = true;
      const f = e.features && e.features[0];
      if (!f || !ctx.maplibre) return;
      const n = Number(f.properties.n);
      const popup = new ctx.maplibre.Popup({ offset: 10, maxWidth: "320px" }).setLngLat(f.geometry.coordinates).setHTML(popupHtml(n)).addTo(map);
      const node = popup.getElement();
      if (node) node.addEventListener("click", (ev: any) => {
        const b = ev.target && ev.target.closest ? ev.target.closest("[data-open-basin]") : null;
        if (!b) return;
        const props = (st.assign[n] || {})[b.dataset.openBasin];
        if (props && ctx.openBasin) { ctx.openBasin(props, b.dataset.openBasin); popup.remove(); }
      });
    });
    map.on("mouseenter", "user-loc-circle", () => { map.getCanvas().style.cursor = "pointer"; });
    map.on("mouseleave", "user-loc-circle", () => { map.getCanvas().style.cursor = ""; });
  }
  refreshDerived();
  render();
}

/** app.ts calls this when the map's species list arrives (names are matched again). */
export function localitiesEntriesChanged(): void {
  if (!st.rows.length) return;
  refreshDerived();
  renderMapSection();
}

function initMapControls(): void {
  el("loc-show").addEventListener("change", () => { st.showOnMap = Boolean(el("loc-show").checked); updateMap(); });
  el("loc-size").addEventListener("change", () => { st.size = String(el("loc-size").value || "m"); updateMap(); });
  el("loc-zoom").addEventListener("click", zoomToPoints);
  el("loc-key").addEventListener("click", (ev: any) => {
    const b = ev.target && ev.target.closest ? ev.target.closest("[data-show-taxon]") : null;
    if (!b) return;
    const m = st.matches[b.dataset.showTaxon];
    if (m && m.entry && ctx && ctx.select) ctx.select(m.entry);
  });
}
