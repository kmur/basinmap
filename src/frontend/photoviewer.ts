// 2026-12-12: full-screen photo viewer for the GBIF photos on record details and species pages. Written
// from a description of the owner's needs (view, step through, zoom, close reliably on phones); no code
// copied. Differences on purpose: no watermark (these photos are their creators', shown under their own
// licences, and the credit line is always visible instead), and only photos photos.ts allows to show.
//
// Closing always works: a pinned × Close button, Esc, the browser's Back button, or a click on the dark area.
// A tap on the photo itself does nothing (it never steals a tap meant for Close). Prev/Next buttons, arrow
// keys, swipes and a strip of thumbnails move between photos; −/100%/+ buttons, the wheel, pinch and
// double-click zoom; dragging pans a zoomed photo. A dialog for assistive technology: focus starts on Close,
// Tab stays inside, focus returns to the photo that opened it. Pure helpers tested in tests/photoviewer.test.mts.

import type { Photo } from "./photos.ts";
import { photoCreditHtml } from "./photos.ts";

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 6;
export const SWIPE_PX = 50;

export function wrapIndex(i: number, n: number): number {
  return n > 0 ? ((i % n) + n) % n : 0;
}

export function clampZoom(z: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number.isFinite(z) ? z : 1));
}

/** Keep a zoomed photo's edges from leaving the stage: the pan allowed on each side. */
export function clampPan(x: number, y: number, zoom: number, imgW: number, imgH: number, boxW: number, boxH: number): [number, number] {
  const mx = Math.max(0, (imgW * zoom - boxW) / 2);
  const my = Math.max(0, (imgH * zoom - boxH) / 2);
  return [Math.min(mx, Math.max(-mx, x)) || 0, Math.min(my, Math.max(-my, y)) || 0];
}

/** -1 previous, 1 next, 0 none: a mostly horizontal movement of at least SWIPE_PX. */
export function swipeDirection(dx: number, dy: number): number {
  if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(dy) * 1.5) return 0;
  return dx < 0 ? 1 : -1;
}

/** GBIF's cached copy at full size (the image cache without a size), for the enlarged view. */
export function largeUrl(p: Photo): string {
  return p.sheet?.large || String(p.thumb || "").replace("/image/cache/200x/", "/image/cache/");
}

function esc(s: any): string {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/** Caption: what the photo shows (when known), the full credit line, and its GBIF record. */
export function viewerCaptionHtml(p: Photo, title: string): string {
  if (p.sheet) return p.sheet.caption;
  const what = title ? `<strong><em>${esc(title)}</em></strong>` : "";
  const ds = p.dataset ? ` · ${esc(p.dataset)}` : "";
  const rec = /^\d{1,12}$/.test(p.occurrenceKey)
    ? ` · <a href="https://www.gbif.org/occurrence/${esc(p.occurrenceKey)}" target="_blank" rel="noopener noreferrer">GBIF record</a>` : "";
  return `${what}${what ? "<br>" : ""}${photoCreditHtml(p)}${ds}${rec}`;
}

export function countText(i: number, n: number): string {
  return n > 0 ? `${i + 1} / ${n}` : "";
}

// --- DOM ------------------------------------------------------------------------------------------------

interface ViewerState {
  photos: Photo[];
  titles: string[];
  i: number;
  zoom: number;
  x: number;
  y: number;
  opener: HTMLElement | null;
  pushed: boolean;
}

let root: HTMLElement | null = null;
let st: ViewerState | null = null;

function q(sel: string): any {
  return root ? root.querySelector(sel) : null;
}

function build(): HTMLElement {
  const el = document.createElement("div");
  el.id = "photo-viewer";
  el.className = "pv hidden";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.setAttribute("aria-label", "Photo viewer");
  el.innerHTML = `
    <div class="pv-stage"><img class="pv-img" alt="" referrerpolicy="no-referrer" draggable="false" /></div>
    <button type="button" class="pv-close" aria-label="Close the photo viewer">× Close</button>
    <button type="button" class="pv-nav pv-prev" aria-label="Previous photo">‹</button>
    <button type="button" class="pv-nav pv-next" aria-label="Next photo">›</button>
    <div class="pv-panel">
      <div class="pv-bar">
        <span class="pv-count" aria-live="polite"></span>
        <span class="pv-zoom" role="group" aria-label="Zoom">
          <button type="button" class="pv-zoom-out" aria-label="Zoom out">−</button>
          <button type="button" class="pv-zoom-reset" aria-label="Fit to screen">100%</button>
          <button type="button" class="pv-zoom-in" aria-label="Zoom in">+</button>
        </span>
      </div>
      <div class="pv-caption"></div>
      <div class="pv-thumbs" role="group" aria-label="All photos"></div>
      <p class="pv-hint">Esc or × to close · ← → next picture · scroll, pinch or double-click to zoom, drag to look around</p>
    </div>`;
  document.body.appendChild(el);
  wire(el);
  return el;
}

function applyTransform(): void {
  const img = q(".pv-img");
  const stage = q(".pv-stage");
  if (!img || !stage || !st) return;
  const [x, y] = clampPan(st.x, st.y, st.zoom, img.clientWidth, img.clientHeight, stage.clientWidth, stage.clientHeight);
  st.x = x;
  st.y = y;
  img.style.transform = `translate(${x}px, ${y}px) scale(${st.zoom})`;
  img.style.cursor = st.zoom > 1 ? "grab" : "default";
  const reset = q(".pv-zoom-reset");
  if (reset) reset.textContent = `${Math.round(st.zoom * 100)}%`;
}

function setZoom(z: number): void {
  if (!st) return;
  st.zoom = clampZoom(z);
  if (st.zoom === 1) { st.x = 0; st.y = 0; }
  applyTransform();
}

function show(i: number): void {
  if (!st || !root) return;
  st.i = wrapIndex(i, st.photos.length);
  st.zoom = 1; st.x = 0; st.y = 0;
  const p = st.photos[st.i];
  const img = q(".pv-img");
  img.onerror = () => { img.onerror = null; img.src = p.thumb; }; // the cache may lack a large copy
  img.removeAttribute("width");
  img.removeAttribute("height");
  if (p.sheet) { // a scan of several megabytes: the small picture at the same size until it is here
    const ask = (waits: number[]) => { // Wikimedia turns the first request away while it makes a size nobody has asked for yet
      if (st?.photos[st.i] !== p) return;
      const scan = new Image();
      scan.referrerPolicy = "no-referrer";
      scan.onload = () => { if (st?.photos[st.i] === p) { img.src = scan.src; img.removeAttribute("width"); img.removeAttribute("height"); } };
      scan.onerror = () => {
        if (waits.length) setTimeout(() => ask(waits.slice(1)), waits[0]);
        else if (st?.photos[st.i] === p) q(".pv-caption").insertAdjacentHTML("beforeend", "<br>The large scan does not load just now; this is the small picture.");
      };
      scan.src = largeUrl(p);
    };
    img.width = 1920;
    img.height = Math.round((1920 * p.sheet.h) / p.sheet.w);
    img.src = p.thumb;
    ask([2000, 5000, 11000, 20000]);
  } else img.src = largeUrl(p);
  img.alt = p.sheet ? p.sheet.alt : `Photo${st.titles[st.i] ? ` of ${st.titles[st.i]}` : ""}${p.creator ? ` by ${p.creator}` : ""}`;
  img.style.transform = "";
  q(".pv-count").textContent = countText(st.i, st.photos.length);
  q(".pv-caption").innerHTML = viewerCaptionHtml(p, st.titles[st.i]);
  const many = st.photos.length > 1;
  q(".pv-prev").hidden = !many;
  q(".pv-next").hidden = !many;
  root.querySelectorAll(".pv-thumb").forEach((b: any, k: number) => b.setAttribute("aria-current", k === st!.i ? "true" : "false"));
  const strip = q(".pv-thumbs"), on = strip.children[st.i] as any;
  if (many && on) strip.scrollLeft = on.offsetLeft - strip.offsetLeft - (strip.clientWidth - on.clientWidth) / 2;
  const reset = q(".pv-zoom-reset");
  if (reset) reset.textContent = "100%";
  if (many && !p.sheet) { const next = new Image(); next.referrerPolicy = "no-referrer"; next.src = largeUrl(st.photos[wrapIndex(st.i + 1, st.photos.length)]); }
}

function close(fromBack = false): void {
  if (!st || !root) return;
  const { opener, pushed } = st;
  st = null;
  root.classList.add("hidden");
  document.body.classList.remove("pv-open");
  (q(".pv-img") as any).src = "";
  if (pushed && !fromBack) {
    try { history.back(); } catch (_err) { /* nothing to undo */ }
  }
  if (opener && typeof opener.focus === "function") opener.focus();
}

function wire(el: HTMLElement): void {
  const stage: any = el.querySelector(".pv-stage");
  const img: any = el.querySelector(".pv-img");
  el.querySelector(".pv-close")!.addEventListener("click", () => close());
  el.querySelector(".pv-prev")!.addEventListener("click", () => st && show(st.i - 1));
  el.querySelector(".pv-next")!.addEventListener("click", () => st && show(st.i + 1));
  el.querySelector(".pv-zoom-in")!.addEventListener("click", () => st && setZoom(st.zoom * 1.5));
  el.querySelector(".pv-zoom-out")!.addEventListener("click", () => st && setZoom(st.zoom / 1.5));
  el.querySelector(".pv-zoom-reset")!.addEventListener("click", () => setZoom(1));
  // the dark area around the photo closes; the photo itself does nothing on a tap
  stage.addEventListener("click", (e: any) => { if (e.target === stage) close(); });
  img.addEventListener("dblclick", () => st && setZoom(st.zoom > 1 ? 1 : 2.5));
  stage.addEventListener("wheel", (e: any) => {
    if (!st) return;
    e.preventDefault();
    setZoom(st.zoom * Math.exp(-e.deltaY * 0.0015));
  }, { passive: false });
  // pointers: one drags (pan when zoomed, swipe when not), two pinch
  const pts = new Map<number, [number, number]>();
  let start: { x: number; y: number; px: number; py: number; zoom: number; dist: number } | null = null;
  const dist = () => { const v = [...pts.values()]; return v.length < 2 ? 0 : Math.hypot(v[0][0] - v[1][0], v[0][1] - v[1][1]); };
  img.addEventListener("pointerdown", (e: any) => {
    if (!st) return;
    img.setPointerCapture?.(e.pointerId);
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    start = { x: e.clientX, y: e.clientY, px: st.x, py: st.y, zoom: st.zoom, dist: dist() };
  });
  img.addEventListener("pointermove", (e: any) => {
    if (!st || !start || !pts.has(e.pointerId)) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size >= 2) {
      const d = dist();
      if (start.dist > 0 && d > 0) setZoom(start.zoom * (d / start.dist));
      else start.dist = d;
      return;
    }
    if (st.zoom > 1) {
      st.x = start.px + (e.clientX - start.x);
      st.y = start.py + (e.clientY - start.y);
      applyTransform();
    }
  });
  const up = (e: any) => {
    if (!st || !start) { pts.delete(e.pointerId); return; }
    const wasSingle = pts.size === 1;
    pts.delete(e.pointerId);
    if (wasSingle && st.zoom === 1) {
      const dir = swipeDirection(e.clientX - start.x, e.clientY - start.y);
      if (dir) show(st.i + dir);
    }
    if (!pts.size) start = null;
  };
  img.addEventListener("pointerup", up);
  img.addEventListener("pointercancel", up);
  el.addEventListener("keydown", (e: any) => {
    if (!st) return;
    // the viewer's keys stay with the viewer (the page closes drawers and menus on Esc too)
    if (["Escape", "ArrowLeft", "ArrowRight", "+", "=", "-"].includes(e.key)) e.stopPropagation();
    if (e.key === "Escape") { e.preventDefault(); close(); return; }
    if (e.key === "ArrowLeft") { e.preventDefault(); show(st.i - 1); return; }
    if (e.key === "ArrowRight") { e.preventDefault(); show(st.i + 1); return; }
    if (e.key === "+" || e.key === "=") { setZoom(st.zoom * 1.5); return; }
    if (e.key === "-") { setZoom(st.zoom / 1.5); return; }
    if (e.key === "Tab") { // keep focus inside the viewer
      const items = [...el.querySelectorAll("button, a[href]")].filter((b: any) => !b.hidden && b.offsetParent !== null) as any[];
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  window.addEventListener("popstate", () => { if (st) close(true); });
  window.addEventListener("resize", () => st && applyTransform());
}

/** Open the viewer on ``photos`` (only those allowed to show), at ``start``. ``titles``: what each shows. */
export function openPhotoViewer(photos: Photo[], start: number, titles: string[] = [], opener: HTMLElement | null = null): void {
  const list = (photos || []).filter((p) => p && p.show);
  if (!list.length) return;
  if (!root) root = build();
  st = { photos: list, titles: list.map((_, k) => titles[k] || titles[0] || ""), i: 0, zoom: 1, x: 0, y: 0, opener, pushed: false };
  const strip = q(".pv-thumbs");
  strip.innerHTML = list.length > 1 ? list.map((p, k) => `<button type="button" class="pv-thumb" data-k="${k}" aria-label="Photo ${k + 1} of ${list.length}">
      <img src="${esc(p.thumb)}" alt="" loading="lazy" referrerpolicy="no-referrer" /></button>`).join("") : "";
  strip.querySelectorAll(".pv-thumb").forEach((b: any) => b.addEventListener("click", () => show(Number(b.dataset.k))));
  root.classList.remove("hidden");
  document.body.classList.add("pv-open");
  try { history.pushState({ photoViewer: true }, ""); st.pushed = true; } catch (_err) { st.pushed = false; }
  show(start);
  (q(".pv-close") as any).focus();
}

export function photoViewerOpen(): boolean {
  return st !== null;
}
