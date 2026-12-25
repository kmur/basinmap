// 2026-12-12: "Digitise a published map" workspace (opened from Your localities). The maths is in figuremap.ts;
// this is the screen. Steps: add the figure (citation first), align it (alignment points or tick marks), check
// it over the map, mark the localities on the figure, place them as cited points in Your localities.
// The figure never leaves the browser: it is drawn from a local object URL, never uploaded, never saved, never
// exported. Only the placed points (with the citation, the method and an uncertainty) go into the list.
import { bestFit, corners, howText, marksToTable, paperToAlpha, PRECISIONS } from "./figuremap.ts";
import type { Fit, Mark, Pair, Tick } from "./figuremap.ts";
import { parseCoordinate, parsePair } from "./localities.ts";
import { KEY_PALETTE } from "./explore.ts";
import { analyse, cleanLabel, findAll, findLike, groupLabel, notMarked, pieceAt } from "./figuredetect.ts";
import type { Box, Desc, LegendEntry } from "./figuredetect.ts";

const WORK_SCHEMA = "basinmap-figure-work/1";
// Phase 3 libraries, loaded from jsdelivr only when used (pinned versions; the figure never leaves the browser:
// these are code downloads, nothing is sent)
const PDFJS = "https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/build/pdf.min.mjs";
const PDFJS_WORKER = "https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/build/pdf.worker.min.mjs";
const TESSERACT = "https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.min.js";
const PDF_MAX_PX = 3000;
const OCR_START_MS = 120000;
// legend and label languages for text recognition (English is always included: species names read well with it)
const OCR_LANGS: [string, string][] = [["", "English"], ["fra", "French"], ["spa", "Spanish"], ["por", "Portuguese"], ["deu", "German"],
  ["ita", "Italian"], ["nld", "Dutch"], ["ind", "Indonesian or Malay"], ["vie", "Vietnamese"], ["rus", "Russian"]];
const MAX_ANALYSE_PX = 25_000_000;

const MAX_BYTES = 60 * 1024 * 1024;
const OVERLAY_MAX_PX = 2048;
const HIT_PX = 9;

interface NameCheck { status: string; label: string; note: string } // localities.matchName's answer

interface Hooks {
  map: () => any;
  checkName?: (name: string) => NameCheck; // 2026-12-13: a species name against the open map's taxonomy
  place: (text: string, label: string, add: boolean) => { replaced: number };
  undoPlace: () => void;
  listSize: () => number;
}

interface WS {
  citation: string;
  unknown: boolean;
  credit: string;
  img: HTMLImageElement | null;
  url: string;
  name: string;
  w: number;
  h: number;
  pairs: Pair[];
  ticks: Tick[];
  marks: Mark[];
  names: string[];
  written: string[]; // a name as written on the figure, kept when the accepted name was taken instead
  sp: number;
  mode: "align" | "tick" | "mark" | "like" | "pan" | "crop";
  pending: { x: number; y: number; kind: "pair" | "tick" } | null;
  view: { s: number; ox: number; oy: number };
  undo: string[];
  precision: string;
  fit: Fit | null;
  overlay: { on: boolean; opacity: number; paper: boolean; url: string; paperUrl: string };
  picking: boolean;
  placedText: string;
  confirmReplace: boolean;
  descs: Desc[] | null; // symbol-sized pieces of the figure, found once (figuredetect.ts)
  scale: number; // analysis scale (1 unless the figure is huge)
  hints: string[]; // per species: the kind of symbol "Find all" grouped ("black squares")
  findNote: string;
  workFor: { name: string; w: number; h: number } | null; // a work file opened before its figure
  pdf: { doc: any; name: string; pages: number; page: number } | null; // a PDF the figure is taken from
  crop: { x0: number; y0: number; x1: number; y1: number } | null; // the box being dragged in crop mode (figure pixels)
  ocrNote: string;
  entries: LegendEntry[]; // legend symbols with their label boxes (figure pixels), from Find all symbols
  reading: boolean;
  ocrLang: string; // "" (English only) or a second language code
}

const ws: WS = {
  citation: "", unknown: false, credit: "", img: null, url: "", name: "", w: 0, h: 0, pairs: [], ticks: [], marks: [],
  names: ["Species 1"], written: [], sp: 1, mode: "align", pending: null, view: { s: 1, ox: 0, oy: 0 }, undo: [], precision: "town", fit: null,
  overlay: { on: false, opacity: 0.6, paper: true, url: "", paperUrl: "" }, picking: false, placedText: "", confirmReplace: false,
  descs: null, scale: 1, hints: [], findNote: "", workFor: null, pdf: null, crop: null, ocrNote: "", entries: [], reading: false, ocrLang: "",
};
let hooks: Hooks | null = null;
let root: HTMLElement | null = null;

function $(id: string): any { return document.getElementById(id); }
function esc(s: any): string {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function colour(sp: number): string { return KEY_PALETTE[(sp - 1) % KEY_PALETTE.length]; }
function precisionKm(): number { return (PRECISIONS.find((p) => p.id === ws.precision) || PRECISIONS[1]).km; }
function precisionLabel(): string { return (PRECISIONS.find((p) => p.id === ws.precision) || PRECISIONS[1]).label; }
function sourceText(): string {
  const c = ws.unknown ? "Source unknown (chosen by the compiler)" : ws.citation.trim();
  return ws.credit.trim() ? `${c}; scan: ${ws.credit.trim()}` : c;
}

function snapshot(): void {
  ws.undo.push(JSON.stringify({ pairs: ws.pairs, ticks: ws.ticks, marks: ws.marks }));
  if (ws.undo.length > 100) ws.undo.shift();
}
function undo(): void {
  const s = ws.undo.pop();
  if (!s) return;
  const d = JSON.parse(s);
  ws.pairs = d.pairs; ws.ticks = d.ticks; ws.marks = d.marks;
  refit();
  draw();
  renderSide();
}

function refit(): void {
  ws.fit = bestFit(ws.pairs, ws.ticks);
  if (ws.overlay.on) void updateOverlay();
}

// --- building the workspace --------------------------------------------------------------------------------

function build(): HTMLElement {
  const el = document.createElement("div");
  el.id = "fig-ws";
  el.className = "fig-ws hidden";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.setAttribute("aria-labelledby", "fig-title");
  el.innerHTML = `
    <div class="fig-head"><h2 id="fig-title">Digitise a published map</h2>
      <span class="muted-note">The figure stays in this browser: it is not uploaded, saved or exported. Only the points you place are kept.</span>
      <button type="button" class="btn btn-small fig-close" id="fig-close" aria-label="Close the workspace">✕ Close</button></div>
    <div class="fig-body">
      <div class="fig-canvas-wrap" id="fig-canvas-wrap"><canvas id="fig-canvas" tabindex="0" aria-label="The figure"></canvas>
        <div class="fig-empty" id="fig-empty">Add a figure (step 1) to begin.</div>
        <div class="fig-zoom"><button type="button" class="btn btn-small" id="fig-zoom-in" aria-label="Zoom in">+</button>
          <button type="button" class="btn btn-small" id="fig-zoom-fit">Fit</button>
          <button type="button" class="btn btn-small" id="fig-zoom-out" aria-label="Zoom out">−</button></div>
      </div>
      <div class="fig-side" id="fig-side"></div>
    </div>`;
  document.body.appendChild(el);
  const bar = document.createElement("div");
  bar.id = "fig-bar";
  bar.className = "fig-bar hidden";
  document.body.appendChild(bar);
  wireCanvas(el.querySelector("#fig-canvas") as HTMLCanvasElement);
  el.querySelector("#fig-close")!.addEventListener("click", () => close());
  el.querySelector("#fig-zoom-in")!.addEventListener("click", () => zoomBy(1.4));
  el.querySelector("#fig-zoom-out")!.addEventListener("click", () => zoomBy(1 / 1.4));
  el.querySelector("#fig-zoom-fit")!.addEventListener("click", () => { fitView(); draw(); });
  el.addEventListener("keydown", onKey);
  window.addEventListener("resize", () => { if (root && !root.classList.contains("hidden")) { sizeCanvas(); draw(); } });
  window.addEventListener("keydown", (e: any) => { if ((e.key === "h" || e.key === "H") && ws.overlay.on && !isTyping(e)) setOverlayVisible(false); });
  window.addEventListener("keyup", (e: any) => { if ((e.key === "h" || e.key === "H") && ws.overlay.on) setOverlayVisible(true); });
  return el;
}

function isTyping(e: any): boolean {
  const t = e.target;
  return Boolean(t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable));
}

function renderSide(): void {
  const side = $("fig-side");
  if (!side) return;
  const hasImg = Boolean(ws.img);
  const okSource = ws.unknown || ws.citation.trim().length >= 5;
  const fit = ws.fit;
  const pairRows = ws.pairs.map((p, i) => `<li><span class="fig-pin">${i + 1}</span> ${p.lat.toFixed(4)}, ${p.lon.toFixed(4)}
      ${fit && fit.residualsKm[i] !== undefined ? `<span class="${fit.residualsKm[i] > Math.max(5, 3 * fit.rmsKm) ? "loc-bad" : "muted"}">±${fmtKm(fit.residualsKm[i])}</span>` : ""}
      <button type="button" class="link-btn" data-del-pair="${i}" aria-label="Remove alignment point ${i + 1}">remove</button></li>`).join("");
  const tickRows = ws.ticks.map((t, i) => `<li>${t.axis === "lon" ? "Longitude" : "Latitude"} ${t.value} at ${t.axis === "lon" ? "x" : "y"} ${Math.round(t.p)}
      <button type="button" class="link-btn" data-del-tick="${i}">remove</button></li>`).join("");
  const counts = ws.names.map((_, k) => ws.marks.filter((m) => m.sp === k + 1).length);
  const labelledMarks = ws.marks.filter((m) => m.label).length;
  const readable = ws.entries.length > 0 || labelledMarks > 0;
  const locMarks = ws.marks.map((m, i) => [m, i] as [Mark, number]).filter(([m]) => m.loc !== undefined);
  const locRows = locMarks.map(([m, i]) => `<li><span class="fig-dot" style="background:${colour(m.sp)}"></span>
    <input type="text" data-mark-loc="${i}" value="${esc(m.loc)}" aria-label="Locality of mark ${i + 1}" /></li>`).join("");
  const doubtful = ws.marks.filter((m) => m.doubt).length;
  const checks = qualityChecks();
  side.innerHTML = `
    <section class="fig-step"><h3>1. The figure and its source</h3>
      <label for="fig-cite">Source citation <small class="muted">(required: author, year, title, journal, figure)</small></label>
      <textarea id="fig-cite" rows="2" placeholder="e.g. Van der Zee &amp; Sonnenberg (2011) Bonn zoological Bulletin 57, Fig. 1">${esc(ws.citation)}</textarea>
      <label class="check"><input type="checkbox" id="fig-unknown"${ws.unknown ? " checked" : ""}/> Source unknown (recorded on every point)</label>
      <label for="fig-credit">Scan or image credit <small class="muted">(optional)</small></label>
      <input id="fig-credit" type="text" value="${esc(ws.credit)}" />
      <label class="btn btn-small${okSource ? "" : " disabled"}" for="fig-file">${hasImg ? "Use another image" : "Add figure image"}</label>
      <input id="fig-file" type="file" accept="image/png,image/jpeg,image/webp" class="sr-only"${okSource ? "" : " disabled"} />
      <label class="btn btn-small btn-ghost${okSource ? "" : " disabled"}" for="fig-pdf">From a PDF page</label>
      <input id="fig-pdf" type="file" accept="application/pdf,.pdf" class="sr-only"${okSource ? "" : " disabled"} />
      ${ws.pdf ? `<div class="fig-pdf-row"><label for="fig-pdf-page">Page</label>
        <input id="fig-pdf-page" type="number" min="1" max="${ws.pdf.pages}" value="${ws.pdf.page}" />
        <span class="muted">of ${ws.pdf.pages}</span> <button type="button" class="btn btn-small" id="fig-pdf-show">Show page</button></div>` : ""}
      ${hasImg ? `<button type="button" class="btn btn-small${ws.mode === "crop" ? " btn-primary" : " btn-ghost"}" id="fig-crop" aria-pressed="${ws.mode === "crop"}">Crop to the figure</button>
        ${ws.mode === "crop" ? `<p class="muted-note">Drag a box around the map on the figure; let go to crop.${ws.pairs.length || ws.marks.length ? " Cropping clears the alignment and marks." : ""}</p>` : ""}` : ""}
      <p class="muted-note">${hasImg ? `${esc(ws.name)} · ${ws.w} × ${ws.h} px` : okSource ? "PNG, JPEG or WebP, up to 60 MB." : "Write the citation first (or tick Source unknown)."}</p>
      ${ws.workFor && !hasImg ? `<p class="loc-bad">Work file opened: add the same figure (${esc(ws.workFor.name)}, ${ws.workFor.w} × ${ws.workFor.h} px) to continue.</p>` : ""}
      <div class="btn-row"><button type="button" class="btn btn-small btn-ghost" id="fig-save-work"${hasImg && (ws.pairs.length || ws.ticks.length || ws.marks.length) ? "" : " disabled"}
        title="Citation, alignment, species names and marks: never the image">Save work file</button>
        <label class="btn btn-small btn-ghost" for="fig-open-work">Open work file</label><input id="fig-open-work" type="file" accept=".json,application/json" class="sr-only" /></div>
    </section>
    <section class="fig-step"${hasImg ? "" : " hidden"}><h3>2. Line it up with the map</h3>
      <div class="fig-modes" role="radiogroup" aria-label="What a click on the figure does">
        ${modeBtn("align", "Alignment point")}${modeBtn("tick", "Tick mark")}${modeBtn("mark", "Mark localities")}${modeBtn("pan", "Move only")}
      </div>
      <p class="muted-note">${ws.mode === "align" ? "Click a spot you can find on a map (a river mouth, a town, a grid crossing), then give its coordinates or pick it on the map. Three or more points warp the figure to fit."
        : ws.mode === "tick" ? "Click a labelled tick on the figure's edge and type its value: two for longitude and two for latitude."
        : ws.mode === "mark" ? "Click each locality symbol. Drag to move, right-click or Delete to remove, keys 1–9 pick a species, Ctrl+Z undoes."
        : "Drag to move around the figure; scroll to zoom."}</p>
      ${ws.pending ? pendingForm() : ""}
      ${pairRows ? `<ol class="fig-list">${pairRows}</ol>` : ""}
      ${tickRows ? `<ul class="fig-list">${tickRows}</ul>` : ""}
      <p>${fit ? `<strong>Aligned</strong> ${fit.kind === "curved" ? `by ${ws.pairs.length} points with a curved fit (the figure looks projected), typical error ±${fmtKm(fit.rmsKm)}`
        : fit.kind === "affine" ? `by ${ws.pairs.length} points, typical error ±${fmtKm(fit.rmsKm)}` : ws.pairs.length === 2 ? "by 2 points (no rotation)" : "by tick marks"}.`
        : `<span class="muted">Not aligned yet: ${ws.pairs.length} point${ws.pairs.length === 1 ? "" : "s"}, ${ws.ticks.length} tick${ws.ticks.length === 1 ? "" : "s"}.</span>`}</p>
      ${fit ? `<button type="button" class="btn btn-small" id="fig-check">Check on the map</button>` : ""}
    </section>
    <section class="fig-step"${hasImg ? "" : " hidden"}><h3>3. Species and marks</h3>
      <div class="btn-row">
        <button type="button" class="btn btn-small${ws.mode === "like" ? " btn-primary" : ""}" id="fig-like" aria-pressed="${ws.mode === "like"}" title="Click one symbol on the figure: every symbol like it is marked as the chosen species">Find like this</button>
        <button type="button" class="btn btn-small" id="fig-all" title="Mark every symbol and sort them by shape, fill, colour and size">Find all symbols</button>
      </div>
      ${ws.mode === "like" ? `<p class="muted-note">Click one symbol of species ${ws.sp} on the figure.</p>` : ""}
      ${ws.findNote ? `<p class="muted-note" aria-live="polite">${esc(ws.findNote)}</p>` : ""}
      <ol class="fig-species">${ws.names.map((n, k) => `<li><span class="fig-dot" style="background:${colour(k + 1)}"></span>
        <button type="button" class="link-btn${ws.sp === k + 1 ? " fig-current" : ""}" data-pick-sp="${k + 1}" aria-pressed="${ws.sp === k + 1}">${k + 1}</button>
        <input type="text" data-sp-name="${k + 1}" value="${esc(n)}" aria-label="Name of species ${k + 1}"${ws.hints[k] ? ` title="${esc(ws.hints[k])}"` : ""} />
        <span class="muted">${counts[k]} mark${counts[k] === 1 ? "" : "s"}${ws.hints[k] ? ` · ${esc(ws.hints[k])}` : ""}</span>${nameCheckHtml(n, k)}</li>`).join("")}</ol>
      ${ws.names.length < 9 ? `<button type="button" class="btn btn-small btn-ghost" id="fig-add-sp">Add a species</button>` : ""}
      ${readable ? `<div class="fig-read"><button type="button" class="btn btn-small" id="fig-read"${ws.reading ? " disabled" : ""}
        title="Text recognition in this browser: the figure is not sent anywhere">${ws.reading ? "Reading…" : "Read the legend and labels"}</button>
        <label class="sr-only" for="fig-ocr-lang">Language of the labels</label>
        <select id="fig-ocr-lang" title="Language of the place labels (English is always read too)">${OCR_LANGS.map(([c, n]) =>
          `<option value="${c}"${c === ws.ocrLang ? " selected" : ""}>${c ? `English and ${n}` : n}</option>`).join("")}</select>
        <span class="muted">${ws.entries.length ? `${ws.entries.length} legend entr${ws.entries.length === 1 ? "y" : "ies"}` : ""}${ws.entries.length && labelledMarks ? ", " : ""}${labelledMarks ? `${labelledMarks} labelled mark${labelledMarks === 1 ? "" : "s"}` : ""}</span></div>` : ""}
      ${ws.ocrNote ? `<p class="muted-note" aria-live="polite">${esc(ws.ocrNote)}</p>` : ""}
      ${locRows ? `<details class="fig-locs" open><summary>Localities from labels (${locMarks.length})</summary>
        <p class="muted-note">Read by text recognition: correct any mistakes. Empty ones are left blank.</p><ol class="fig-list">${locRows}</ol></details>` : ""}
      ${doubtful ? `<div class="fig-doubt"><p><strong>${doubtful} mark${doubtful === 1 ? "" : "s"} to check</strong> (dashed): ${esc(doubtReasons().replace(/\?$/, ""))}.
        Click a dashed mark to accept it, or right-click to remove it.</p>
        <div class="btn-row"><button type="button" class="btn btn-small" id="fig-next-doubt">Show the next one</button>
        <button type="button" class="btn btn-small btn-ghost" id="fig-accept-doubt">Accept all</button>
        <button type="button" class="btn btn-small btn-ghost" id="fig-drop-doubt">Remove all</button></div></div>` : ""}
    </section>
    <section class="fig-step"${hasImg ? "" : " hidden"}><h3>4. Place on the map</h3>
      <label for="fig-precision">How precise is the figure?</label>
      <select id="fig-precision">${PRECISIONS.map((p) => `<option value="${p.id}"${p.id === ws.precision ? " selected" : ""}>${esc(p.label)}</option>`).join("")}</select>
      <p class="muted-note">Each point's uncertainty adds this, the alignment's error and the size of one figure pixel on the ground.</p>
      ${checks.length ? `<div class="fig-checks"><p><strong>Before placing</strong></p><ul>${checks.map((c) => `<li>${esc(c)}</li>`).join("")}</ul></div>` : ""}
      ${ws.confirmReplace ? `<p>Your localities already holds a list of ${hooks ? hooks.listSize() : 0} rows.</p>
        <div class="btn-row"><button type="button" class="btn btn-small btn-primary" id="fig-place-add">Add to the list</button>
        <button type="button" class="btn btn-small" id="fig-place-yes">Replace the list</button>
        <button type="button" class="btn btn-small btn-ghost" id="fig-place-no">Cancel</button></div>
        <p class="muted-note">Adding keeps its checked rows (with your corrections) and leaves out rejected and left-out ones. Undo placing brings the list back either way.</p>`
        : `<button type="button" class="btn btn-small btn-primary" id="fig-place"${fit && ws.marks.length && okSource ? "" : " disabled"}>Place ${ws.marks.length} point${ws.marks.length === 1 ? "" : "s"} in Your localities</button>`}
      ${ws.placedText ? `<button type="button" class="btn btn-small btn-ghost" id="fig-unplace">Undo placing</button>` : ""}
      <p class="muted-note" id="fig-place-note" aria-live="polite"></p>
    </section>`;
  bindSide();
}

function modeBtn(m: string, label: string): string {
  return `<button type="button" class="btn btn-small${ws.mode === m ? " btn-primary" : " btn-ghost"}" role="radio" aria-checked="${ws.mode === m}" data-mode="${m}">${label}</button>`;
}

function pendingForm(): string {
  const p = ws.pending!;
  if (p.kind === "tick") {
    return `<div class="fig-pending"><p>Tick at pixel ${Math.round(p.x)}, ${Math.round(p.y)}. It marks:</p>
      <label class="check"><input type="radio" name="fig-axis" value="lon" checked /> a longitude (on the top or bottom edge)</label>
      <label class="check"><input type="radio" name="fig-axis" value="lat" /> a latitude (on the left or right edge)</label>
      <input id="fig-tick-value" type="text" placeholder="e.g. 12°W or 8°30′N" aria-label="Tick value" />
      <div class="btn-row"><button type="button" class="btn btn-small btn-primary" id="fig-tick-ok">Add tick</button>
      <button type="button" class="btn btn-small btn-ghost" id="fig-pending-cancel">Cancel</button></div><p class="loc-bad" id="fig-pending-err"></p></div>`;
  }
  return `<div class="fig-pending"><p>Spot at pixel ${Math.round(p.x)}, ${Math.round(p.y)}. Where is it on the map?</p>
    <input id="fig-pair-value" type="text" placeholder="latitude, longitude (e.g. 7.95, -12.43 or 7°57′N 12°26′W)" aria-label="Coordinates of this spot" />
    <div class="btn-row"><button type="button" class="btn btn-small btn-primary" id="fig-pair-ok">Add point</button>
    <button type="button" class="btn btn-small" id="fig-pair-pick">Pick it on the map</button>
    <button type="button" class="btn btn-small btn-ghost" id="fig-pending-cancel">Cancel</button></div><p class="loc-bad" id="fig-pending-err"></p></div>`;
}

function bindSide(): void {
  const side = $("fig-side");
  const on = (id: string, ev: string, fn: any) => { const n = $(id); if (n) n.addEventListener(ev, fn); };
  on("fig-cite", "input", (e: any) => {
    const before = ws.unknown || ws.citation.trim().length >= 5;
    ws.citation = String(e.target.value || "").slice(0, 600);
    if (before !== (ws.unknown || ws.citation.trim().length >= 5)) { renderSide(); const c = $("fig-cite"); if (c) { c.focus(); c.setSelectionRange(c.value.length, c.value.length); } }
  });
  on("fig-unknown", "change", (e: any) => { ws.unknown = Boolean(e.target.checked); renderSide(); });
  on("fig-credit", "input", (e: any) => { ws.credit = String(e.target.value || "").slice(0, 200); });
  on("fig-file", "change", (e: any) => { const f = e.target.files && e.target.files[0]; if (f) { ws.pdf = null; void loadImage(f); } });
  on("fig-pdf", "change", (e: any) => { const f = e.target.files && e.target.files[0]; if (f) void openPdf(f); });
  on("fig-pdf-show", "click", () => { const n = Number(($("fig-pdf-page") || {}).value || 1); void showPdfPage(n); });
  on("fig-crop", "click", () => { ws.mode = ws.mode === "crop" ? "pan" : "crop"; ws.crop = null; renderSide(); draw(); });
  side.querySelectorAll("[data-mode]").forEach((b: any) => b.addEventListener("click", () => { ws.mode = b.dataset.mode; ws.pending = null; renderSide(); draw(); }));
  side.querySelectorAll("[data-del-pair]").forEach((b: any) => b.addEventListener("click", () => { snapshot(); ws.pairs.splice(Number(b.dataset.delPair), 1); refit(); renderSide(); draw(); }));
  side.querySelectorAll("[data-del-tick]").forEach((b: any) => b.addEventListener("click", () => { snapshot(); ws.ticks.splice(Number(b.dataset.delTick), 1); refit(); renderSide(); draw(); }));
  side.querySelectorAll("[data-pick-sp]").forEach((b: any) => b.addEventListener("click", () => { ws.sp = Number(b.dataset.pickSp); ws.mode = "mark"; renderSide(); draw(); }));
  side.querySelectorAll("[data-sp-name]").forEach((i: any) => i.addEventListener("change", () => renderSide()));
  side.querySelectorAll("[data-use-name]").forEach((b: any) => b.addEventListener("click", () => {
    const k = Number(b.dataset.useName);
    if (!ws.written[k]) ws.written[k] = ws.names[k];
    ws.names[k] = String(b.dataset.label || "").slice(0, 120);
    renderSide();
  }));
  side.querySelectorAll("[data-sp-name]").forEach((i: any) => i.addEventListener("input", () => {
    ws.names[Number(i.dataset.spName) - 1] = String(i.value || "").slice(0, 120);
    ws.written[Number(i.dataset.spName) - 1] = ""; // typed by hand: no longer the figure's wording
  }));
  on("fig-add-sp", "click", () => { ws.names.push(`Species ${ws.names.length + 1}`); ws.sp = ws.names.length; renderSide(); });
  on("fig-pending-cancel", "click", () => { ws.pending = null; renderSide(); draw(); });
  on("fig-pair-ok", "click", () => addPairFromText());
  on("fig-pair-value", "keydown", (e: any) => { if (e.key === "Enter") { e.preventDefault(); addPairFromText(); } });
  on("fig-pair-pick", "click", () => startPicking());
  on("fig-tick-ok", "click", () => addTick());
  on("fig-tick-value", "keydown", (e: any) => { if (e.key === "Enter") { e.preventDefault(); addTick(); } });
  on("fig-check", "click", () => { ws.overlay.on = true; void updateOverlay(); minimise("check"); });
  on("fig-precision", "change", (e: any) => { ws.precision = String(e.target.value); });
  on("fig-place", "click", () => place(false, false));
  on("fig-place-yes", "click", () => place(true, false));
  on("fig-place-add", "click", () => place(true, true));
  on("fig-like", "click", () => { ws.mode = ws.mode === "like" ? "mark" : "like"; renderSide(); });
  on("fig-all", "click", () => findAllSymbols());
  on("fig-read", "click", () => { void readLabels(); });
  on("fig-ocr-lang", "change", (e: any) => { const v = String(e.target.value || ""); ws.ocrLang = OCR_LANGS.some(([c]) => c === v) ? v : ""; });
  side.querySelectorAll("[data-mark-loc]").forEach((i: any) => i.addEventListener("input", () => {
    const m = ws.marks[Number(i.dataset.markLoc)];
    if (m) { m.loc = String(i.value || "").slice(0, 120); readMarks.delete(m); }
  }));
  on("fig-next-doubt", "click", () => showNextDoubt());
  on("fig-accept-doubt", "click", () => { snapshot(); ws.marks.forEach((m) => { m.doubt = false; m.why = ""; }); draw(); renderSide(); });
  on("fig-drop-doubt", "click", () => { snapshot(); ws.marks = ws.marks.filter((m) => !m.doubt); draw(); renderSide(); });
  on("fig-save-work", "click", () => saveWork());
  on("fig-open-work", "change", (e: any) => { const f = e.target.files && e.target.files[0]; if (f) void openWork(f); });
  on("fig-place-no", "click", () => { ws.confirmReplace = false; renderSide(); });
  on("fig-unplace", "click", () => { if (hooks) hooks.undoPlace(); ws.placedText = ""; renderSide(); note("The list is back as it was before placing."); });
  const v = $("fig-pair-value") || $("fig-tick-value");
  if (v) v.focus();
}

function note(text: string): void { const n = $("fig-place-note"); if (n) n.textContent = text; }
function err(text: string): void { const n = $("fig-pending-err"); if (n) n.textContent = text; }

function addPairFromText(): void {
  if (!ws.pending) return;
  const raw = String(($("fig-pair-value") || {}).value || "");
  const p = parsePair(raw);
  if (!p.ok || p.lat.value === null || p.lon.value === null) { err("Give latitude and longitude, e.g. 7.95, -12.43 or 7°57′N 12°26′W."); return; }
  addPair(p.lat.value, p.lon.value);
}

function addPair(lat: number, lon: number): void {
  if (!ws.pending) return;
  snapshot();
  ws.pairs.push({ px: ws.pending.x, py: ws.pending.y, lat, lon });
  ws.pending = null;
  refit();
  renderSide();
  draw();
}

function addTick(): void {
  if (!ws.pending) return;
  const axisEl = document.querySelector('input[name="fig-axis"]:checked') as any;
  const axis = axisEl && axisEl.value === "lat" ? "lat" : "lon";
  const c = parseCoordinate(String(($("fig-tick-value") || {}).value || ""), axis);
  if (c.value === null || c.error) { err(`Give the ${axis === "lon" ? "longitude" : "latitude"} printed at the tick, e.g. ${axis === "lon" ? "12°W" : "8°30′N"}.`); return; }
  snapshot();
  ws.ticks.push({ axis, p: axis === "lon" ? ws.pending.x : ws.pending.y, value: c.value });
  ws.pending = null;
  refit();
  renderSide();
  draw();
}

function place(confirmed: boolean, add: boolean): void {
  if (!hooks || !ws.fit || !ws.marks.length) return;
  if (!confirmed && hooks.listSize() > 0 && !ws.placedText) { ws.confirmReplace = true; renderSide(); return; }
  ws.confirmReplace = false;
  const how = howText(ws.fit, precisionLabel(), ws.pairs.length);
  const text = marksToTable(ws.marks, ws.names, ws.fit, precisionKm(), sourceText(), how, ws.written);
  hooks.place(text, `${ws.marks.length} points placed from ${ws.unknown ? "a figure of unknown source" : "the figure"}${add ? ", added to your list" : ""}`, add);
  ws.placedText = text;
  renderSide();
  note(`Placed ${ws.marks.length} point${ws.marks.length === 1 ? "" : "s"} in Your localities, each with the citation and an uncertainty. Check them there; exports carry the source.`);
  close(); // show the list; "Digitise a published map" reopens the work as it was
}

// --- the figure canvas --------------------------------------------------------------------------------------

function sizeCanvas(): void {
  const c = $("fig-canvas") as HTMLCanvasElement;
  const wrap = $("fig-canvas-wrap");
  if (!c || !wrap) return;
  const r = wrap.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  c.width = Math.max(1, Math.round(r.width * dpr));
  c.height = Math.max(1, Math.round(r.height * dpr));
  c.style.width = `${r.width}px`;
  c.style.height = `${r.height}px`;
}

function fitView(): void {
  const c = $("fig-canvas") as HTMLCanvasElement;
  if (!c || !ws.img) return;
  const dpr = window.devicePixelRatio || 1;
  const cw = c.width / dpr, ch = c.height / dpr;
  const s = Math.min(cw / ws.w, ch / ws.h) * 0.96;
  ws.view = { s, ox: (cw - ws.w * s) / 2, oy: (ch - ws.h * s) / 2 };
}

function zoomBy(f: number, cx?: number, cy?: number): void {
  const c = $("fig-canvas") as HTMLCanvasElement;
  if (!c) return;
  const dpr = window.devicePixelRatio || 1;
  const x = cx ?? c.width / dpr / 2, y = cy ?? c.height / dpr / 2;
  const s = Math.min(40, Math.max(0.02, ws.view.s * f));
  const ix = (x - ws.view.ox) / ws.view.s, iy = (y - ws.view.oy) / ws.view.s;
  ws.view = { s, ox: x - ix * s, oy: y - iy * s };
  draw();
}

function toImage(sx: number, sy: number): [number, number] { return [(sx - ws.view.ox) / ws.view.s, (sy - ws.view.oy) / ws.view.s]; }
function toScreen(ix: number, iy: number): [number, number] { return [ix * ws.view.s + ws.view.ox, iy * ws.view.s + ws.view.oy]; }

function draw(): void {
  const c = $("fig-canvas") as HTMLCanvasElement;
  if (!c) return;
  const g = c.getContext("2d")!;
  const dpr = window.devicePixelRatio || 1;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = "#e5e7eb";
  g.fillRect(0, 0, c.width, c.height);
  $("fig-empty").style.display = ws.img ? "none" : "";
  if (!ws.img) return;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.imageSmoothingEnabled = ws.view.s < 2;
  g.drawImage(ws.img, ws.view.ox, ws.view.oy, ws.w * ws.view.s, ws.h * ws.view.s);
  // alignment points: crosshairs with their number
  ws.pairs.forEach((p, i) => {
    const [x, y] = toScreen(p.px, p.py);
    g.strokeStyle = "#111827"; g.lineWidth = 3; cross(g, x, y, 9);
    g.strokeStyle = "#fbbf24"; g.lineWidth = 1.5; cross(g, x, y, 9);
    label(g, String(i + 1), x + 8, y - 8);
  });
  ws.ticks.forEach((t) => {
    const [x, y] = t.axis === "lon" ? toScreen(t.p, 0) : toScreen(0, t.p);
    g.strokeStyle = "#dc2626"; g.lineWidth = 2; g.beginPath();
    if (t.axis === "lon") { g.moveTo(x, ws.view.oy); g.lineTo(x, ws.view.oy + ws.h * ws.view.s); }
    else { g.moveTo(ws.view.ox, y); g.lineTo(ws.view.ox + ws.w * ws.view.s, y); }
    g.setLineDash([6, 4]); g.stroke(); g.setLineDash([]);
  });
  if (ws.crop) {
    const [x0, y0] = toScreen(Math.min(ws.crop.x0, ws.crop.x1), Math.min(ws.crop.y0, ws.crop.y1));
    const [x1, y1] = toScreen(Math.max(ws.crop.x0, ws.crop.x1), Math.max(ws.crop.y0, ws.crop.y1));
    g.fillStyle = "rgba(37, 99, 235, 0.12)"; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    g.strokeStyle = "#2563eb"; g.lineWidth = 2; g.setLineDash([6, 4]); g.strokeRect(x0, y0, x1 - x0, y1 - y0); g.setLineDash([]);
  }
  if (ws.pending) {
    const [x, y] = toScreen(ws.pending.x, ws.pending.y);
    g.strokeStyle = "#2563eb"; g.lineWidth = 2; cross(g, x, y, 12);
  }
  // marks: a ring in the species' colour with its number
  for (const m of ws.marks) {
    const [x, y] = toScreen(m.x, m.y);
    g.beginPath(); g.arc(x, y, m.doubt ? 9 : 7, 0, Math.PI * 2);
    if (m.doubt) g.setLineDash([4, 3]);
    g.lineWidth = 3; g.strokeStyle = "#111827"; g.stroke();
    g.lineWidth = 2; g.strokeStyle = colour(m.sp); g.stroke();
    g.setLineDash([]);
    label(g, String(m.sp), x + 7, y + 13);
  }
}

function cross(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  g.beginPath(); g.moveTo(x - r, y); g.lineTo(x + r, y); g.moveTo(x, y - r); g.lineTo(x, y + r); g.stroke();
}
function label(g: CanvasRenderingContext2D, t: string, x: number, y: number): void {
  g.font = "bold 11px system-ui, sans-serif"; g.lineWidth = 3; g.strokeStyle = "#fff"; g.strokeText(t, x, y); g.fillStyle = "#111827"; g.fillText(t, x, y);
}

function hitMark(sx: number, sy: number): number {
  let best = -1, bestD = HIT_PX;
  ws.marks.forEach((m, i) => { const [x, y] = toScreen(m.x, m.y); const d = Math.hypot(x - sx, y - sy); if (d <= bestD) { best = i; bestD = d; } });
  return best;
}

function wireCanvas(c: HTMLCanvasElement): void {
  let down: { x: number; y: number; ox: number; oy: number; mark: number; moved: boolean } | null = null;
  const pos = (e: any): [number, number] => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  c.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    if (!ws.img) return;
    const [sx, sy] = pos(e);
    const k = hitMark(sx, sy);
    if (k >= 0) { snapshot(); ws.marks.splice(k, 1); draw(); renderSide(); }
  });
  c.addEventListener("pointerdown", (e: any) => {
    if (!ws.img || e.button !== 0) return;
    c.setPointerCapture(e.pointerId);
    const [sx, sy] = pos(e);
    if (ws.mode === "crop") {
      const [ix, iy] = toImage(sx, sy);
      ws.crop = { x0: clampX(ix), y0: clampY(iy), x1: clampX(ix), y1: clampY(iy) };
      down = null;
      return;
    }
    const mark = ws.mode === "mark" || ws.mode === "like" ? hitMark(sx, sy) : -1;
    if (mark >= 0) snapshot();
    down = { x: sx, y: sy, ox: ws.view.ox, oy: ws.view.oy, mark, moved: false };
  });
  c.addEventListener("pointermove", (e: any) => {
    if (ws.mode === "crop" && ws.crop && e.buttons === 1) {
      const [ix, iy] = toImage(...pos(e));
      ws.crop.x1 = clampX(ix); ws.crop.y1 = clampY(iy);
      draw();
      return;
    }
    if (!down) return;
    const [sx, sy] = pos(e);
    if (Math.hypot(sx - down.x, sy - down.y) > 4) down.moved = true;
    if (!down.moved) return;
    if (down.mark >= 0) {
      const [ix, iy] = toImage(sx, sy);
      ws.marks[down.mark] = { ...ws.marks[down.mark], x: clampX(ix), y: clampY(iy) };
    } else {
      ws.view.ox = down.ox + (sx - down.x);
      ws.view.oy = down.oy + (sy - down.y);
    }
    draw();
  });
  c.addEventListener("pointerup", (e: any) => {
    if (ws.mode === "crop" && ws.crop) { void cropTo(ws.crop); ws.crop = null; return; }
    if (!down) return;
    const d = down;
    down = null;
    if (d.moved) { if (d.mark >= 0) renderSide(); return; }
    if (d.mark >= 0) { // a click on a mark: accepts a doubtful one, otherwise nothing to undo
      const m = ws.marks[d.mark];
      if (m && m.doubt) { m.doubt = false; m.why = ""; draw(); renderSide(); } else ws.undo.pop();
      return;
    }
    const [sx, sy] = pos(e);
    const [ix, iy] = toImage(sx, sy);
    if (ix < 0 || iy < 0 || ix > ws.w || iy > ws.h) return;
    if (ws.mode === "like") { findLikeAt(ix, iy); return; }
    if (ws.mode === "mark") {
      snapshot();
      ws.marks.push({ x: ix, y: iy, sp: ws.sp });
      draw();
      renderSide();
    } else if (ws.mode === "align" || ws.mode === "tick") {
      ws.pending = { x: ix, y: iy, kind: ws.mode === "tick" ? "tick" : "pair" };
      draw();
      renderSide();
    }
  });
  c.addEventListener("wheel", (e: any) => {
    if (!ws.img) return;
    e.preventDefault();
    const [sx, sy] = pos(e);
    zoomBy(Math.exp(-e.deltaY * 0.0015), sx, sy);
  }, { passive: false });
}

function clampX(x: number): number { return Math.min(ws.w, Math.max(0, x)); }
function clampY(y: number): number { return Math.min(ws.h, Math.max(0, y)); }

function onKey(e: any): void {
  if (isTyping(e)) {
    if (e.key === "Escape" && ws.pending) { ws.pending = null; renderSide(); draw(); e.stopPropagation(); }
    return;
  }
  if ((e.ctrlKey || e.metaKey) && (e.key === "z" || e.key === "Z")) { e.preventDefault(); e.stopPropagation(); undo(); return; }
  if (/^[1-9]$/.test(e.key) && Number(e.key) <= ws.names.length) { ws.sp = Number(e.key); ws.mode = "mark"; renderSide(); draw(); return; }
  if ((e.key === "Delete" || e.key === "Backspace") && ws.mode === "mark" && ws.marks.length) { snapshot(); ws.marks.pop(); draw(); renderSide(); return; }
  if (e.key === "Escape") { e.stopPropagation(); if (ws.pending) { ws.pending = null; renderSide(); draw(); } else close(); }
}

async function loadImage(f: File | Blob, name?: string): Promise<void> {
  if (!/^image\/(png|jpeg|webp)$/.test(f.type)) { note("Use a PNG, JPEG or WebP image."); return; }
  if (f.size > MAX_BYTES) { note("That image is over 60 MB."); return; }
  if (ws.url) URL.revokeObjectURL(ws.url);
  const url = URL.createObjectURL(f); // local only: never uploaded
  const img = new Image();
  img.decoding = "async";
  img.src = url;
  try { await img.decode(); } catch (_e) { note("The image could not be read."); URL.revokeObjectURL(url); return; }
  const keep = ws.workFor && ws.workFor.w === img.naturalWidth && ws.workFor.h === img.naturalHeight;
  ws.img = img; ws.url = url; ws.name = String(name || (f as any).name || "figure").slice(0, 120); ws.w = img.naturalWidth; ws.h = img.naturalHeight;
  ws.descs = null; ws.findNote = ""; ws.entries = []; ws.ocrNote = ""; readMarks = new WeakSet<Mark>(); lastReadLangs = "";
  if (keep) { ws.workFor = null; ws.undo = []; ws.pending = null; refit(); } // the work file's marks belong to this figure
  else { ws.pairs = []; ws.ticks = []; ws.marks = []; ws.undo = []; ws.fit = null; ws.pending = null; ws.placedText = ""; ws.hints = []; ws.workFor = null; }
  ws.overlay.url = ""; ws.overlay.paperUrl = "";
  sizeCanvas();
  fitView();
  draw();
  renderSide();
}

// --- finding symbols, checks, work files ---------------------------------------------------------------------

/** The figure's symbol-sized pieces, found once per image (scaled down only for very large figures). */
function descriptions(): Desc[] {
  if (ws.descs) return ws.descs;
  if (!ws.img) return [];
  const k = Math.min(1, Math.sqrt(MAX_ANALYSE_PX / (ws.w * ws.h)));
  const cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.round(ws.w * k)); cv.height = Math.max(1, Math.round(ws.h * k));
  const g = cv.getContext("2d", { willReadFrequently: true })!;
  g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height); // transparent figures read as paper
  g.drawImage(ws.img, 0, 0, cv.width, cv.height);
  const data = g.getImageData(0, 0, cv.width, cv.height).data;
  ws.scale = k;
  ws.descs = analyse(data, cv.width, cv.height);
  return ws.descs;
}

function toFigure(f: { x: number; y: number }): { x: number; y: number } {
  return { x: f.x / ws.scale, y: f.y / ws.scale };
}

function findLikeAt(ix: number, iy: number): void {
  const descs = descriptions();
  const t = pieceAt(descs, ix * ws.scale, iy * ws.scale);
  if (!t) { ws.findNote = "No symbol there: click right on one."; renderSide(); return; }
  const found = notMarked(findLike(t, descs, ws.sp).map((f) => ({ ...f, ...toFigure(f) })), ws.marks);
  snapshot();
  for (const f of found) ws.marks.push({ x: f.x, y: f.y, sp: ws.sp, doubt: f.doubt, why: f.why });
  if (!ws.hints[ws.sp - 1]) ws.hints[ws.sp - 1] = groupLabel(t);
  const d = found.filter((f) => f.doubt).length;
  ws.findNote = `Found ${found.length} ${groupLabel(t)}${d ? `, ${d} to check` : ""} as species ${ws.sp}.`;
  ws.mode = "mark";
  draw();
  renderSide();
}

function findAllSymbols(): void {
  const descs = descriptions();
  const { found, groups, legend, entries } = findAll(descs);
  const fig = (b: Box): [number, number, number, number] => [b[0] / ws.scale, b[1] / ws.scale, b[2] / ws.scale, b[3] / ws.scale];
  ws.entries = entries.filter((e) => e.group >= 1 && e.group <= 9).map((e) => ({ ...e, box: fig(e.box), label: fig(e.label) }));
  if (!found.length) { ws.findNote = "No symbols found. Try Find like this on one symbol, or mark them by hand."; renderSide(); return; }
  snapshot();
  const keep = groups.slice(0, 9);
  // species slots: keep names already typed; otherwise one slot per kind of symbol
  ws.names = keep.map((g, i) => (ws.names[i] && !/^Species \d+$/.test(ws.names[i]) ? ws.names[i] : `Species ${i + 1}`));
  ws.hints = keep.map((g) => g.label);
  const fresh = notMarked(found.filter((f) => f.group <= 9).map((f) => ({ ...f, ...toFigure(f) })), ws.marks);
  for (const f of fresh) ws.marks.push({ x: f.x, y: f.y, sp: f.group, doubt: f.doubt, why: f.why, ...(f.label ? { label: fig(f.label) } : {}) });
  const d = fresh.filter((f) => f.doubt).length;
  ws.findNote = `Found ${fresh.length} symbols of ${keep.length} kind${keep.length === 1 ? "" : "s"}${groups.length > 9 ? ` (${groups.length - 9} more kinds left out: mark them with Find like this)` : ""}${d ? `; ${d} to check` : ""}. Name each species below; letters, lines and borders are left out${legend ? `, and so are ${legend} symbols in what looks like the legend box` : ""}.`;
  ws.mode = "mark";
  ws.sp = 1;
  draw();
  renderSide();
}

function doubtReasons(): string {
  const why = new Map<string, number>();
  for (const m of ws.marks) if (m.doubt) why.set(m.why || "uncertain", (why.get(m.why || "uncertain") || 0) + 1);
  return [...why.entries()].map(([k, n]) => `${n} ${k}`).join(", ");
}

function showNextDoubt(): void {
  const m = ws.marks.find((x) => x.doubt);
  const c = $("fig-canvas") as HTMLCanvasElement;
  if (!m || !c) return;
  const dpr = window.devicePixelRatio || 1;
  const s = Math.max(ws.view.s, 3);
  ws.view = { s, ox: c.width / dpr / 2 - m.x * s, oy: c.height / dpr / 2 - m.y * s };
  draw();
}

/** Things to look at before placing (shown in step 4). */
function qualityChecks(): string[] {
  const out: string[] = [];
  const d = ws.marks.filter((m) => m.doubt).length;
  if (d) out.push(`${d} dashed mark${d === 1 ? "" : "s"} not checked yet (they are placed too if you go on).`);
  if (ws.ocrNote && /^Read /.test(ws.ocrNote)) out.push("Names and localities were read by text recognition: check their spelling against the figure.");
  const fit = ws.fit;
  if (fit && fit.kind === "affine" && ws.pairs.length >= 4) {
    fit.residualsKm.forEach((r, i) => { if (r > Math.max(5, 3 * fit.rmsKm)) out.push(`Alignment point ${i + 1} is ${r.toFixed(1)} km off the others' fit: check it or remove it.`); });
  }
  if (fit && fit.kind === "affine" && ws.pairs.length === 3) out.push("Three alignment points fit exactly, so their error cannot be judged: a fourth one checks the others.");
  const used = new Set(ws.marks.map((m) => m.sp));
  for (const sp of used) if (/^Species \d+$/.test((ws.names[sp - 1] || "").trim()) || !(ws.names[sp - 1] || "").trim()) out.push(`Species ${sp} has no name yet.`);
  return out;
}

function saveWork(): void {
  if (!ws.img) return;
  const doc = { schema: WORK_SCHEMA, app: "basinmap.org", about: "Digitise a published map: the work on one figure. The figure itself is not in this file.",
    image: { name: ws.name, w: ws.w, h: ws.h }, citation: ws.citation, unknown: ws.unknown, credit: ws.credit,
    pairs: ws.pairs, ticks: ws.ticks, marks: ws.marks, names: ws.names, written: ws.written, hints: ws.hints, precision: ws.precision, saved: new Date().toISOString() };
  const blob = new Blob([JSON.stringify(doc, null, 1) + "\n"], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${ws.name.replace(/\.[a-z]+$/i, "") || "figure"}-work.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

const num = (v: any) => (Number.isFinite(Number(v)) ? Number(v) : NaN);

/** A work file, checked field by field (nothing from it is run or shown as HTML). */
export function parseWork(text: string): any | null {
  let d: any;
  try { d = JSON.parse(text); } catch (_e) { return null; }
  if (!d || d.schema !== WORK_SCHEMA || !d.image) return null;
  const w = num(d.image.w), h = num(d.image.h);
  if (!(w > 0 && h > 0)) return null;
  const inImg = (x: number, y: number) => x >= 0 && y >= 0 && x <= w && y <= h;
  return {
    image: { name: String(d.image.name || "").slice(0, 120), w, h },
    citation: String(d.citation || "").slice(0, 600), unknown: Boolean(d.unknown), credit: String(d.credit || "").slice(0, 200),
    pairs: (Array.isArray(d.pairs) ? d.pairs : []).map((p: any) => ({ px: num(p.px), py: num(p.py), lon: num(p.lon), lat: num(p.lat) }))
      .filter((p: any) => inImg(p.px, p.py) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180).slice(0, 50),
    ticks: (Array.isArray(d.ticks) ? d.ticks : []).map((t: any) => ({ axis: t.axis === "lat" ? "lat" : "lon", p: num(t.p), value: num(t.value) }))
      .filter((t: any) => Number.isFinite(t.p) && Number.isFinite(t.value)).slice(0, 8),
    marks: (Array.isArray(d.marks) ? d.marks : []).map((m: any) => ({ x: num(m.x), y: num(m.y), sp: Math.min(9, Math.max(1, Math.round(num(m.sp)) || 1)),
      doubt: Boolean(m.doubt), why: String(m.why || "").slice(0, 60),
      ...(Array.isArray(m.label) && m.label.length === 4 && m.label.every((v: any) => Number.isFinite(Number(v))) ? { label: m.label.map(Number) } : {}),
      ...(typeof m.loc === "string" ? { loc: m.loc.slice(0, 120) } : {}) })).filter((m: any) => inImg(m.x, m.y)).slice(0, 20000),
    names: (Array.isArray(d.names) ? d.names : []).map((n: any) => String(n || "").slice(0, 120)).slice(0, 9),
    written: (Array.isArray(d.written) ? d.written : []).map((n: any) => String(n || "").slice(0, 120)).slice(0, 9),
    hints: (Array.isArray(d.hints) ? d.hints : []).map((n: any) => String(n || "").slice(0, 60)).slice(0, 9),
    precision: PRECISIONS.some((p) => p.id === d.precision) ? d.precision : "town",
  };
}

async function openWork(f: File): Promise<void> {
  const w = parseWork(await f.text());
  if (!w) { ws.findNote = "That file is not a work file from Digitise a published map."; renderSide(); return; }
  Object.assign(ws, { citation: w.citation, unknown: w.unknown, credit: w.credit, pairs: w.pairs, ticks: w.ticks, marks: w.marks,
    names: w.names.length ? w.names : ["Species 1"], written: w.written || [], hints: w.hints, precision: w.precision, undo: [], pending: null, placedText: "" });
  const same = ws.img && ws.w === w.image.w && ws.h === w.image.h;
  ws.workFor = same ? null : w.image;
  if (!same) { ws.img = null; ws.descs = null; }
  refit();
  ws.findNote = same ? `Opened the work file: ${w.marks.length} marks.` : "";
  draw();
  renderSide();
}

// --- species names against the map's taxonomy (2026-12-13) -------------------------------------------------

/** A line under a species name: in this map, a synonym or common name (with the accepted name to take), a
 * possible misspelling, or not in this map. Placeholder names ("Species 2") get none. */
function nameCheckHtml(name: string, k: number): string {
  const n = String(name || "").trim();
  if (!hooks || !hooks.checkName || !n || /^Species \d+$/.test(n)) return "";
  const c = hooks.checkName(n);
  const was = ws.written[k] && ws.written[k] !== n ? ` <span class="muted">(written ${esc(ws.written[k])} on the figure)</span>` : "";
  const use = (label: string) => `<button type="button" class="link-btn" data-use-name="${k}" data-label="${esc(label)}">Use ${esc(label)}</button>`;
  let body = "";
  if (c.status === "exact") body = `<span class="cl-chip cl-ok">in this map</span>${was}`;
  else if (c.status === "synonym") body = `<span class="cl-chip cl-syn">synonym</span> ${esc(c.note)} · ${use(c.label)}`;
  else if (c.status === "common") body = `<span class="cl-chip cl-syn">common name</span> ${esc(c.note)} · ${use(c.label)}`;
  else if (c.status === "spelling") body = `<span class="cl-chip cl-warn">spelling?</span> ${use(c.label)}`;
  else if (c.status === "genus") body = `<span class="muted">${esc(c.note)}</span>`;
  else if (c.status === "none") body = `<span class="muted">Not in this map's species list (it may be on another map).</span>`;
  return body ? `<div class="fig-name-check">${body}</div>` : "";
}

// --- PDF pages and cropping (phase 3) ------------------------------------------------------------------------

let pdfjs: any = null;
export async function loadPdfjs(): Promise<any> {
  if (pdfjs) return pdfjs;
  const mod: any = await import(PDFJS);
  // a worker cannot be started from another site directly; a local module that imports it can
  const shim = URL.createObjectURL(new Blob([`import "${PDFJS_WORKER}";`], { type: "text/javascript" }));
  mod.GlobalWorkerOptions.workerSrc = shim;
  pdfjs = mod;
  return mod;
}

async function openPdf(f: File): Promise<void> {
  if (f.size > MAX_BYTES * 2) { note("That PDF is over 120 MB."); return; }
  note("Opening the PDF (the PDF reader loads once, about 1 MB)…");
  try {
    const lib = await loadPdfjs();
    const doc = await lib.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise;
    ws.pdf = { doc, name: f.name.slice(0, 100), pages: doc.numPages, page: 1 };
    renderSide();
    await showPdfPage(1);
  } catch (err: any) {
    ws.pdf = null;
    renderSide();
    note(`The PDF could not be opened${err && err.message ? `: ${String(err.message).slice(0, 120)}` : ""}.`);
  }
}

async function showPdfPage(n: number): Promise<void> {
  if (!ws.pdf) return;
  const page = Math.min(ws.pdf.pages, Math.max(1, Math.round(n) || 1));
  ws.pdf.page = page;
  const pg = await ws.pdf.doc.getPage(page);
  const base = pg.getViewport({ scale: 1 });
  const scale = Math.min(6, PDF_MAX_PX / Math.max(base.width, base.height));
  const viewport = pg.getViewport({ scale });
  const cv = document.createElement("canvas");
  cv.width = Math.round(viewport.width); cv.height = Math.round(viewport.height);
  const g = cv.getContext("2d")!;
  g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height);
  await pg.render({ canvas: cv, canvasContext: g, viewport }).promise;
  const blob: Blob = await new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error("render"))), "image/png"));
  await loadImage(blob, `${ws.pdf.name}, page ${page}`);
  ws.mode = "crop";
  renderSide();
  note(`Page ${page} shown. Drag a box around the map to crop to it.`);
}

/** Replace the figure by a part of it (cropping a PDF page or a scan to the map). */
async function cropTo(r: { x0: number; y0: number; x1: number; y1: number }): Promise<void> {
  if (!ws.img) return;
  const x0 = Math.floor(Math.min(r.x0, r.x1)), y0 = Math.floor(Math.min(r.y0, r.y1));
  const w = Math.ceil(Math.abs(r.x1 - r.x0)), h = Math.ceil(Math.abs(r.y1 - r.y0));
  if (w < 40 || h < 40) { ws.mode = "crop"; draw(); note("Drag a larger box around the map."); return; }
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  cv.getContext("2d")!.drawImage(ws.img, x0, y0, w, h, 0, 0, w, h);
  const blob: Blob = await new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error("crop"))), "image/png"));
  const name = `${ws.name.replace(/, cropped$/, "")}, cropped`;
  ws.workFor = null;
  await loadImage(blob, name);
  ws.mode = "align";
  renderSide();
  note(`Cropped to ${w} × ${h} px. Now line it up with the map.`);
}

// --- reading the legend and labels (phase 3) -----------------------------------------------------------------

// text recognition workers by language set: "eng" for species names (Latin reads best with it) and, when a label
// language is chosen, "<lang>+eng" for place labels (the chosen language first: it decides accents)
const ocrWorkers = new Map<string, Promise<any>>();
// localities text recognition filled in and the user has not edited since: a read in another language may replace them
let readMarks = new WeakSet<Mark>();
let lastReadLangs = "";
function loadScript(src: string): Promise<void> {
  return new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = src; s.async = true; s.crossOrigin = "anonymous";
    s.onload = () => res(); s.onerror = () => rej(new Error(`could not load ${src}`));
    document.head.appendChild(s);
  });
}
function textReader(langs: string): Promise<any> {
  for (const [k, old] of ocrWorkers) if (k !== "eng" && k !== langs) { ocrWorkers.delete(k); old.then((w) => w.terminate()).catch(() => {}); }
  let p = ocrWorkers.get(langs);
  if (!p) {
    p = (async () => {
      if (!(window as any).Tesseract) await loadScript(TESSERACT);
      // a language file that cannot be downloaded can leave the worker waiting: give up after two minutes
      let timer: any;
      const w = await Promise.race([(window as any).Tesseract.createWorker(langs, 1),
        new Promise((_, rej) => { timer = setTimeout(() => rej(new Error("the text recognition files did not download")), OCR_START_MS); })]);
      clearTimeout(timer);
      await w.setParameters({ tessedit_pageseg_mode: "7" }); // one line of text
      return w;
    })();
    ocrWorkers.set(langs, p);
    p.catch(() => { ocrWorkers.delete(langs); });
  }
  return p;
}

/** A box of the figure, enlarged (small print reads better larger) on white. */
function cropCanvas(b: number[]): HTMLCanvasElement {
  const x0 = Math.max(0, Math.floor(b[0])), y0 = Math.max(0, Math.floor(b[1]));
  const w = Math.max(1, Math.min(ws.w, Math.ceil(b[2])) - x0), h = Math.max(1, Math.min(ws.h, Math.ceil(b[3])) - y0);
  const k = Math.max(1, Math.min(4, Math.ceil(72 / h))); // whole-number enlargement: fractional scales blur letter spacing
  const cv = document.createElement("canvas");
  cv.width = Math.round(w * k); cv.height = Math.round(h * k);
  const g = cv.getContext("2d")!;
  g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height);
  g.imageSmoothingQuality = "high";
  g.drawImage(ws.img!, x0, y0, w, h, 0, 0, cv.width, cv.height);
  return cv;
}

async function readLabels(): Promise<void> {
  if (!ws.img || ws.reading) return;
  ws.reading = true;
  ws.ocrNote = `Loading text recognition (about ${ws.ocrLang ? 10 : 5} MB the first time; the figure stays in this browser)…`;
  renderSide();
  try {
    const langs = ws.ocrLang ? `${ws.ocrLang}+eng` : "eng";
    let names = 0, locs = 0;
    const read = async (b: number[], ls: string) => cleanLabel((await (await textReader(ls)).recognize(cropCanvas(b))).data.text || "");
    snapshot();
    const done = new Set<number>();
    for (const e of ws.entries) {
      if (done.has(e.group)) continue;
      const k = e.group - 1;
      if (ws.names[k] && !/^Species \d+$/.test(ws.names[k].trim())) continue; // a name already given stays (names are read in English)
      const text = await read(e.label, "eng");
      if (text) { while (ws.names.length <= k) ws.names.push(`Species ${ws.names.length + 1}`); ws.names[k] = text; names++; done.add(e.group); }
    }
    const todo = ws.marks.filter((m) => m.label && (!(m.loc && m.loc.trim()) || (readMarks.has(m) && lastReadLangs !== langs)));
    for (let i = 0; i < todo.length; i++) {
      if (i % 5 === 0) { ws.ocrNote = `Reading labels… ${i} of ${todo.length}`; renderSide(); }
      todo[i].loc = await read(todo[i].label!, langs);
      if (todo[i].loc) { locs++; readMarks.add(todo[i]); }
    }
    lastReadLangs = langs;
    ws.ocrNote = names || locs
      ? `Read ${names} species name${names === 1 ? "" : "s"} from the legend and ${locs} localit${locs === 1 ? "y" : "ies"} from labels. Check the spelling.`
      : "No text could be read from the legend or labels.";
  } catch (err: any) {
    ws.ocrNote = `Text recognition could not start${err && err.message ? ` (${String(err.message).slice(0, 100)})` : ""}. Type the names instead.`;
  } finally {
    ws.reading = false;
    renderSide();
  }
}

// --- the figure over the map ---------------------------------------------------------------------------------

function overlayImage(paper: boolean): string {
  if (!ws.img) return "";
  const k = Math.min(1, OVERLAY_MAX_PX / Math.max(ws.w, ws.h));
  const cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.round(ws.w * k)); cv.height = Math.max(1, Math.round(ws.h * k));
  const g = cv.getContext("2d")!;
  g.drawImage(ws.img, 0, 0, cv.width, cv.height);
  if (paper) {
    const d = g.getImageData(0, 0, cv.width, cv.height);
    paperToAlpha(d.data);
    g.putImageData(d, 0, 0);
  }
  return cv.toDataURL("image/png"); // stays in this page's memory
}

async function updateOverlay(): Promise<void> {
  const map = hooks ? hooks.map() : null;
  if (!map || !ws.fit || !ws.img) return;
  const url = ws.overlay.paper ? (ws.overlay.paperUrl ||= overlayImage(true)) : (ws.overlay.url ||= overlayImage(false));
  const coords = corners(ws.fit, ws.w, ws.h);
  const src = map.getSource("fig-overlay");
  if (src && src.updateImage) src.updateImage({ url, coordinates: coords });
  else {
    map.addSource("fig-overlay", { type: "image", url, coordinates: coords });
    const before = (map.getStyle()?.layers || []).find((l: any) => l.type === "circle" || l.type === "symbol")?.id;
    map.addLayer({ id: "fig-overlay", type: "raster", source: "fig-overlay", paint: { "raster-opacity": ws.overlay.opacity, "raster-fade-duration": 0 } }, before);
  }
  map.setPaintProperty("fig-overlay", "raster-opacity", ws.overlay.opacity);
  setOverlayVisible(ws.overlay.on);
}

function setOverlayVisible(v: boolean): void {
  const map = hooks ? hooks.map() : null;
  if (map && map.getLayer("fig-overlay")) map.setLayoutProperty("fig-overlay", "visibility", v ? "visible" : "none");
}

function removeOverlay(): void {
  const map = hooks ? hooks.map() : null;
  if (!map) return;
  if (map.getLayer("fig-overlay")) map.removeLayer("fig-overlay");
  if (map.getSource("fig-overlay")) map.removeSource("fig-overlay");
}

function fmtKm(km: number): string { return km < 1 ? `${Math.round(km * 1000)} m` : `${km < 10 ? km.toFixed(1) : Math.round(km)} km`; }

// --- minimised: checking on the map or picking a spot -----------------------------------------------------------

function minimise(why: "check" | "pick"): void {
  if (!root) return;
  root.classList.add("hidden");
  const bar = $("fig-bar");
  bar.classList.remove("hidden");
  bar.innerHTML = why === "pick"
    ? `<strong>Click the same spot on the map.</strong> <button type="button" class="btn btn-small btn-ghost" id="fig-bar-back">Cancel</button>`
    : `<span class="fig-credit">Reference: ${esc(sourceText().slice(0, 140))} · not included in exports</span>
       <label>Opacity <input type="range" id="fig-bar-op" min="0.1" max="1" step="0.05" value="${ws.overlay.opacity}" /></label>
       <label class="check"><input type="checkbox" id="fig-bar-paper"${ws.overlay.paper ? " checked" : ""} /> Hide white paper</label>
       <span class="muted-note">Hold H to see the map underneath.</span>
       <button type="button" class="btn btn-small btn-primary" id="fig-bar-back">Back to the figure</button>
       <button type="button" class="btn btn-small btn-ghost" id="fig-bar-off">Remove from the map</button>`;
  $("fig-bar-back").addEventListener("click", () => { ws.picking = false; restore(); });
  const op = $("fig-bar-op");
  if (op) op.addEventListener("input", () => { ws.overlay.opacity = Number(op.value); const m = hooks && hooks.map(); if (m && m.getLayer("fig-overlay")) m.setPaintProperty("fig-overlay", "raster-opacity", ws.overlay.opacity); });
  const pp = $("fig-bar-paper");
  if (pp) pp.addEventListener("change", () => { ws.overlay.paper = Boolean(pp.checked); void updateOverlay(); });
  const off = $("fig-bar-off");
  if (off) off.addEventListener("click", () => { ws.overlay.on = false; removeOverlay(); restore(); });
  if (why === "check") zoomMapToFigure();
}

function restore(): void {
  $("fig-bar").classList.add("hidden");
  if (!root) return;
  root.classList.remove("hidden");
  sizeCanvas();
  draw();
  renderSide();
}

function zoomMapToFigure(): void {
  const map = hooks ? hooks.map() : null;
  if (!map || !ws.fit) return;
  const c = corners(ws.fit, ws.w, ws.h);
  const lons = c.map((p) => p[0]), lats = c.map((p) => p[1]);
  // keep the figure clear of the Your localities panel, which covers the right of the map
  const drawer = document.getElementById("loc-drawer");
  const canvas = map.getCanvas().getBoundingClientRect();
  let right = 40;
  if (drawer && !drawer.classList.contains("hidden")) {
    const overlap = canvas.right - drawer.getBoundingClientRect().left;
    if (overlap > 0 && canvas.width - overlap - 40 > 160) right = Math.round(overlap) + 40;
  }
  map.fitBounds([[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]],
    { padding: { top: 40, left: 40, bottom: 120, right }, duration: 600 });
}

function startPicking(): void {
  if (!ws.pending) return;
  ws.picking = true;
  minimise("pick");
}

/** app.ts passes every map click here first; true when it was used to pick an alignment spot. */
export function figureMapClick(e: any): boolean {
  if (!ws.picking || !ws.pending || !e || !e.lngLat) return false;
  ws.picking = false;
  addPair(Number(e.lngLat.lat.toFixed(6)), Number(e.lngLat.lng.toFixed(6)));
  restore();
  return true;
}

// --- open and close ------------------------------------------------------------------------------------------

export function openFigureWorkspace(h: Hooks): void {
  hooks = h;
  if (!root) root = build();
  root.classList.remove("hidden");
  $("fig-bar").classList.add("hidden");
  document.body.classList.add("fig-open");
  sizeCanvas();
  if (ws.img) draw(); else draw();
  renderSide();
  const first = ws.img ? $("fig-canvas") : $("fig-cite");
  if (first) first.focus();
}

function close(): void {
  if (!root) return;
  root.classList.add("hidden");
  $("fig-bar").classList.add("hidden");
  document.body.classList.remove("fig-open");
  ws.picking = false;
  // the work stays in this page (reopen to continue); the overlay stays on the map until removed
}

/** For tests and the panel: is anything placed or marked? */
export function figureState(): { marks: number; pairs: number; ticks: number; aligned: boolean; view: { s: number; ox: number; oy: number }; rmsKm: number;
  fit: string; name: string; w: number; h: number; mode: string } {
  return { marks: ws.marks.length, pairs: ws.pairs.length, ticks: ws.ticks.length, aligned: Boolean(ws.fit), view: { ...ws.view },
    rmsKm: ws.fit ? ws.fit.rmsKm : -1, fit: ws.fit ? ws.fit.kind : "", name: ws.name, w: ws.w, h: ws.h, mode: ws.mode };
}
