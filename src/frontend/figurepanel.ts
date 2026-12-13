// 2026-12-12: "Digitise a published map" workspace (opened from Your localities). The maths is in figuremap.ts;
// this is the screen. Steps: add the figure (citation first), align it (alignment points or tick marks), check
// it over the map, mark the localities on the figure, place them as cited points in Your localities.
// The figure never leaves the browser: it is drawn from a local object URL, never uploaded, never saved, never
// exported. Only the placed points (with the citation, the method and an uncertainty) go into the list.
import { bestFit, corners, howText, marksToTable, paperToAlpha, PRECISIONS } from "./figuremap.ts";
import type { Fit, Mark, Pair, Tick } from "./figuremap.ts";
import { parseCoordinate, parsePair } from "./localities.ts";
import { KEY_PALETTE } from "./explore.ts";

const MAX_BYTES = 60 * 1024 * 1024;
const OVERLAY_MAX_PX = 2048;
const HIT_PX = 9;

interface Hooks {
  map: () => any;
  place: (text: string, label: string) => { replaced: number };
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
  sp: number;
  mode: "align" | "tick" | "mark" | "pan";
  pending: { x: number; y: number; kind: "pair" | "tick" } | null;
  view: { s: number; ox: number; oy: number };
  undo: string[];
  precision: string;
  fit: Fit | null;
  overlay: { on: boolean; opacity: number; paper: boolean; url: string; paperUrl: string };
  picking: boolean;
  placedText: string;
  confirmReplace: boolean;
}

const ws: WS = {
  citation: "", unknown: false, credit: "", img: null, url: "", name: "", w: 0, h: 0, pairs: [], ticks: [], marks: [],
  names: ["Species 1"], sp: 1, mode: "align", pending: null, view: { s: 1, ox: 0, oy: 0 }, undo: [], precision: "town", fit: null,
  overlay: { on: false, opacity: 0.6, paper: true, url: "", paperUrl: "" }, picking: false, placedText: "", confirmReplace: false,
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
  side.innerHTML = `
    <section class="fig-step"><h3>1. The figure and its source</h3>
      <label for="fig-cite">Source citation <small class="muted">(required: author, year, title, journal, figure)</small></label>
      <textarea id="fig-cite" rows="2" placeholder="e.g. Van der Zee &amp; Sonnenberg (2011) Bonn zoological Bulletin 57, Fig. 1">${esc(ws.citation)}</textarea>
      <label class="check"><input type="checkbox" id="fig-unknown"${ws.unknown ? " checked" : ""}/> Source unknown (recorded on every point)</label>
      <label for="fig-credit">Scan or image credit <small class="muted">(optional)</small></label>
      <input id="fig-credit" type="text" value="${esc(ws.credit)}" />
      <label class="btn btn-small${okSource ? "" : " disabled"}" for="fig-file">${hasImg ? "Use another image" : "Add figure image"}</label>
      <input id="fig-file" type="file" accept="image/png,image/jpeg,image/webp" class="sr-only"${okSource ? "" : " disabled"} />
      <p class="muted-note">${hasImg ? `${esc(ws.name)} · ${ws.w} × ${ws.h} px` : okSource ? "PNG, JPEG or WebP, up to 60 MB." : "Write the citation first (or tick Source unknown)."}</p>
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
      <p>${fit ? `<strong>Aligned</strong> ${fit.kind === "affine" ? `by ${ws.pairs.length} points, typical error ±${fmtKm(fit.rmsKm)}` : ws.pairs.length === 2 ? "by 2 points (no rotation)" : "by tick marks"}.`
        : `<span class="muted">Not aligned yet: ${ws.pairs.length} point${ws.pairs.length === 1 ? "" : "s"}, ${ws.ticks.length} tick${ws.ticks.length === 1 ? "" : "s"}.</span>`}</p>
      ${fit ? `<button type="button" class="btn btn-small" id="fig-check">Check on the map</button>` : ""}
    </section>
    <section class="fig-step"${hasImg ? "" : " hidden"}><h3>3. Species</h3>
      <ol class="fig-species">${ws.names.map((n, k) => `<li><span class="fig-dot" style="background:${colour(k + 1)}"></span>
        <button type="button" class="link-btn${ws.sp === k + 1 ? " fig-current" : ""}" data-pick-sp="${k + 1}" aria-pressed="${ws.sp === k + 1}">${k + 1}</button>
        <input type="text" data-sp-name="${k + 1}" value="${esc(n)}" aria-label="Name of species ${k + 1}" />
        <span class="muted">${counts[k]} mark${counts[k] === 1 ? "" : "s"}</span></li>`).join("")}</ol>
      ${ws.names.length < 9 ? `<button type="button" class="btn btn-small btn-ghost" id="fig-add-sp">Add a species</button>` : ""}
    </section>
    <section class="fig-step"${hasImg ? "" : " hidden"}><h3>4. Place on the map</h3>
      <label for="fig-precision">How precise is the figure?</label>
      <select id="fig-precision">${PRECISIONS.map((p) => `<option value="${p.id}"${p.id === ws.precision ? " selected" : ""}>${esc(p.label)}</option>`).join("")}</select>
      <p class="muted-note">Each point's uncertainty adds this, the alignment's error and the size of one figure pixel on the ground.</p>
      ${ws.confirmReplace ? `<p class="loc-bad">Your localities already holds a list of ${hooks ? hooks.listSize() : 0} rows. Placing replaces it (Undo placing brings it back).</p>
        <div class="btn-row"><button type="button" class="btn btn-small btn-primary" id="fig-place-yes">Replace and place</button>
        <button type="button" class="btn btn-small btn-ghost" id="fig-place-no">Cancel</button></div>`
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
  on("fig-file", "change", (e: any) => { const f = e.target.files && e.target.files[0]; if (f) void loadImage(f); });
  side.querySelectorAll("[data-mode]").forEach((b: any) => b.addEventListener("click", () => { ws.mode = b.dataset.mode; ws.pending = null; renderSide(); draw(); }));
  side.querySelectorAll("[data-del-pair]").forEach((b: any) => b.addEventListener("click", () => { snapshot(); ws.pairs.splice(Number(b.dataset.delPair), 1); refit(); renderSide(); draw(); }));
  side.querySelectorAll("[data-del-tick]").forEach((b: any) => b.addEventListener("click", () => { snapshot(); ws.ticks.splice(Number(b.dataset.delTick), 1); refit(); renderSide(); draw(); }));
  side.querySelectorAll("[data-pick-sp]").forEach((b: any) => b.addEventListener("click", () => { ws.sp = Number(b.dataset.pickSp); ws.mode = "mark"; renderSide(); draw(); }));
  side.querySelectorAll("[data-sp-name]").forEach((i: any) => i.addEventListener("input", () => { ws.names[Number(i.dataset.spName) - 1] = String(i.value || "").slice(0, 120); }));
  on("fig-add-sp", "click", () => { ws.names.push(`Species ${ws.names.length + 1}`); ws.sp = ws.names.length; renderSide(); });
  on("fig-pending-cancel", "click", () => { ws.pending = null; renderSide(); draw(); });
  on("fig-pair-ok", "click", () => addPairFromText());
  on("fig-pair-value", "keydown", (e: any) => { if (e.key === "Enter") { e.preventDefault(); addPairFromText(); } });
  on("fig-pair-pick", "click", () => startPicking());
  on("fig-tick-ok", "click", () => addTick());
  on("fig-tick-value", "keydown", (e: any) => { if (e.key === "Enter") { e.preventDefault(); addTick(); } });
  on("fig-check", "click", () => { ws.overlay.on = true; void updateOverlay(); minimise("check"); });
  on("fig-precision", "change", (e: any) => { ws.precision = String(e.target.value); });
  on("fig-place", "click", () => place(false));
  on("fig-place-yes", "click", () => place(true));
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

function place(confirmed: boolean): void {
  if (!hooks || !ws.fit || !ws.marks.length) return;
  if (!confirmed && hooks.listSize() > 0 && !ws.placedText) { ws.confirmReplace = true; renderSide(); return; }
  ws.confirmReplace = false;
  const text = marksToTable(ws.marks, ws.names, ws.fit, precisionKm(), sourceText(), howText(ws.fit, precisionLabel(), ws.pairs.length));
  hooks.place(text, `${ws.marks.length} points placed from ${ws.unknown ? "a figure of unknown source" : "the figure"}`);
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
  if (ws.pending) {
    const [x, y] = toScreen(ws.pending.x, ws.pending.y);
    g.strokeStyle = "#2563eb"; g.lineWidth = 2; cross(g, x, y, 12);
  }
  // marks: a ring in the species' colour with its number
  for (const m of ws.marks) {
    const [x, y] = toScreen(m.x, m.y);
    g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2);
    g.lineWidth = 3; g.strokeStyle = "#111827"; g.stroke();
    g.lineWidth = 2; g.strokeStyle = colour(m.sp); g.stroke();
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
    const mark = ws.mode === "mark" ? hitMark(sx, sy) : -1;
    if (mark >= 0) snapshot();
    down = { x: sx, y: sy, ox: ws.view.ox, oy: ws.view.oy, mark, moved: false };
  });
  c.addEventListener("pointermove", (e: any) => {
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
    if (!down) return;
    const d = down;
    down = null;
    if (d.moved) { if (d.mark >= 0) renderSide(); return; }
    if (d.mark >= 0) { ws.undo.pop(); return; } // a click on a mark without moving it: nothing to undo
    const [sx, sy] = pos(e);
    const [ix, iy] = toImage(sx, sy);
    if (ix < 0 || iy < 0 || ix > ws.w || iy > ws.h) return;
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

async function loadImage(f: File): Promise<void> {
  if (!/^image\/(png|jpeg|webp)$/.test(f.type)) { note("Use a PNG, JPEG or WebP image."); return; }
  if (f.size > MAX_BYTES) { note("That image is over 60 MB."); return; }
  if (ws.url) URL.revokeObjectURL(ws.url);
  const url = URL.createObjectURL(f); // local only: never uploaded
  const img = new Image();
  img.decoding = "async";
  img.src = url;
  try { await img.decode(); } catch (_e) { note("The image could not be read."); URL.revokeObjectURL(url); return; }
  ws.img = img; ws.url = url; ws.name = f.name.slice(0, 120); ws.w = img.naturalWidth; ws.h = img.naturalHeight;
  ws.pairs = []; ws.ticks = []; ws.marks = []; ws.undo = []; ws.fit = null; ws.pending = null; ws.placedText = "";
  ws.overlay.url = ""; ws.overlay.paperUrl = "";
  sizeCanvas();
  fitView();
  draw();
  renderSide();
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
    const before = map.getStyle().layers.find((l: any) => l.type === "circle" || l.type === "symbol")?.id;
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
export function figureState(): { marks: number; pairs: number; ticks: number; aligned: boolean; view: { s: number; ox: number; oy: number }; rmsKm: number } {
  return { marks: ws.marks.length, pairs: ws.pairs.length, ticks: ws.ticks.length, aligned: Boolean(ws.fit), view: { ...ws.view },
    rmsKm: ws.fit ? ws.fit.rmsKm : -1 };
}
