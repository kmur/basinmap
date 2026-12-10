// Stage 17 part 1: the "Your localities" panel. Paste a list (or a table copied from a web page),
// open a CSV/TSV/text/JSON file, choose the columns, then review every row: accepted, accepted
// with a warning, or rejected, with swap / edit / leave-out corrections. Points stay in the
// browser; nothing is uploaded. Parsing and checks live in localities.ts (unit-tested).
import {
  FIELDS, FIELD_LABELS, acceptedRows, editRow, parsePair, pickTable,
  readTable, reviewRows, rowsToCsv, suggestMapping, summarize, swapRow, tableToText,
} from "./localities.ts";

const MAX_ROWS_SHOWN = 300;
const MAX_FILE_BYTES = 20 * 1024 * 1024;

const FORMAT_NAMES: any = {
  delimited: "a table", bracketed: "a list with places in brackets", text: "lines of text",
  geojson: "GeoJSON points", gbif: "GBIF occurrence search results", json: "JSON records",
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
}

const st: LocState = { table: null, mapping: null, rows: [], saved: {}, fixes: {}, onlyProblems: false, editing: -1, listeners: [] };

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
      <small class="muted-note">${esc(sample(m[f]).slice(0, 80))}</small>
    </label>`).join("");
  const s = summarize(st.rows);
  const parts = [`<strong>${(s.ok + s.warn).toLocaleString("en-US")}</strong> of ${s.total.toLocaleString("en-US")} rows ready`];
  if (s.warn) parts.push(`${s.warn} with a warning`);
  if (s.rejected) parts.push(`<span class="loc-bad">${s.rejected} rejected</span>`);
  if (s.excluded) parts.push(`${s.excluded} left out`);
  el("loc-summary").innerHTML = parts.join(" · ") +
    (s.swaps ? `<br><span class="loc-bad">${s.swaps} row${s.swaps === 1 ? " looks" : "s look"} as if latitude and longitude were swapped.</span> Check them and use Swap: nothing is changed without you.` : "");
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
      if (r.swap || r.swapped) actions.push(`<button type="button" class="btn btn-small${r.swap ? " btn-primary" : " btn-ghost"}" data-swap="${r.n}">${r.swapped ? "Undo swap" : "Swap"}</button>`);
      actions.push(`<button type="button" class="btn btn-small btn-ghost" data-edit="${r.n}">Edit</button>`);
      actions.push(`<button type="button" class="btn btn-small btn-ghost" data-toggle="${r.n}">${r.status === "excluded" ? "Include" : "Leave out"}</button>`);
    }
    const notes = r.problems.map((p: string) => esc(p.replace(/^Rejected: /, ""))).concat(r.swapped ? ["swapped by you"] : [], r.edited ? ["edited by you"] : []);
    return `<tr class="loc-row loc-${r.status}">
      <td>${r.n}</td><td class="loc-icon" title="${esc(r.status)}">${icon}</td>
      <td>${esc(r.species) || '<span class="muted-note">—</span>'}${r.locality ? `<br><small class="muted-note">${esc(r.locality.slice(0, 80))}</small>` : ""}</td>
      ${coords}<td>${notes.join("; ")}</td><td class="loc-actions">${actions.join(" ")}</td></tr>`;
  }).join("");
  el("loc-table").innerHTML = `<thead><tr><th>Row</th><th></th><th>Species</th><th>Latitude</th><th>Longitude</th><th>Check</th><th></th></tr></thead><tbody>${rowsHtml}</tbody>`;
  el("loc-more").textContent = shown.length > MAX_ROWS_SHOWN ? `Showing the first ${MAX_ROWS_SHOWN} of ${shown.length.toLocaleString("en-US")} rows. Every row is kept.` : "";
  el("loc-download").disabled = !(s.ok + s.warn);
}

function review(): void {
  if (!st.table || !st.mapping) { st.rows = []; render(); changed(); return; }
  const left = new Set(st.rows.filter((r: any) => r.status === "excluded").map((r: any) => r.n));
  st.saved = {};
  st.rows = reviewRows(st.table, st.mapping).map((r0: any) => {
    const fx = st.fixes[r0.n];
    const r = fx ? { ...editRow(r0, fx.lat, fx.lon), edited: fx.edited, swapped: fx.swapped } : r0;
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
  st.mapping = suggestMapping(st.table);
  const m = st.mapping;
  status.textContent = (m.lat < 0 || m.lon < 0) && m.coords < 0
    ? "No coordinate columns were recognised: choose them below."
    : "";
  review();
}

function setRow(n: number, r: any): void {
  if (r.edited || r.swapped) st.fixes[n] = { lat: String(r.lat === null ? "" : r.lat), lon: String(r.lon === null ? "" : r.lon), edited: r.edited, swapped: r.swapped };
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
    if (r && lat && lon) setRow(r.n, editRow({ ...r, swapped: false }, String(lat.value), String(lon.value)));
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
function onPaste(ev: any): void {
  const html = ev.clipboardData && ev.clipboardData.getData ? ev.clipboardData.getData("text/html") : "";
  if (!html || html.indexOf("<table") < 0) return;
  let doc: any = null;
  try { doc = new DOMParser().parseFromString(html, "text/html"); } catch (e) { return; }
  const tables: string[][][] = Array.from(doc.querySelectorAll("table")).map((tb: any) =>
    Array.from(tb.querySelectorAll("tr")).map((tr: any) =>
      Array.from(tr.querySelectorAll("th,td")).map((c: any) => String(c.textContent || "").trim())));
  const i = pickTable(tables);
  if (i < 0) return;
  ev.preventDefault();
  const text = tableToText(tables[i]);
  el("loc-text").value = text;
  load(text);
  if (tables.length > 1) el("loc-status").textContent = `The page had ${tables.length} tables; kept the one with coordinates (table ${i + 1}).`;
}

function download(): void {
  const csv = rowsToCsv(st.rows);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "basinmap-localities-checked.csv";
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
  el("loc-read").addEventListener("click", () => load(String(el("loc-text").value || "")));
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
    render();
    changed();
  });
  el("loc-file").addEventListener("change", () => {
    const f = el("loc-file").files && el("loc-file").files[0];
    if (!f) return;
    if (f.size > MAX_FILE_BYTES) { el("loc-status").textContent = "That file is over 20 MB; split it into smaller lists."; return; }
    const r = new FileReader();
    r.onload = () => {
      const text = String(r.result || "");
      el("loc-text").value = text.length > 200000 ? text.slice(0, 200000) + "\n…" : text;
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
    review();
  });
  el("loc-only-problems").addEventListener("change", () => { st.onlyProblems = Boolean(el("loc-only-problems").checked); render(); });
  el("loc-table").addEventListener("click", onTableClick);
  el("loc-table").addEventListener("keydown", (ev: any) => {
    if (ev.key === "Enter" && ev.target && ev.target.classList && ev.target.classList.contains("loc-edit")) {
      ev.preventDefault();
      const n = ev.target.dataset.editLat || ev.target.dataset.editLon;
      const save = document.querySelector(`[data-save="${n}"]`) as any;
      if (save) save.click();
    } else if (ev.key === "Escape" && st.editing >= 0) { st.editing = -1; render(); }
  });
  el("loc-download").addEventListener("click", download);
  render();
}
