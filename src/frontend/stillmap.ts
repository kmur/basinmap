// 2027-01-02: the maps of /genus, /tree, /place and /collector in a browser without WebGL: the same basins, shores and places in
// the same colors, on a still picture of the land (minimap.ts), where only a sentence stood. Each can be chosen with a click or
// the keyboard; it cannot be moved or zoomed. The sums are unit-tested in tests/stillmap.test.mts.
import { frameOf, landWhenBare, pathOf, tileLayers, westOf, type Frame, type Ring } from "./minimap.ts";

export interface StillCell { id: string; rings: Ring[]; color: string; opacity: number; line?: boolean } // line: a lake's shore
export interface StillDot { id: string; at: [number, number]; r: number; color: string; opacity: number; title: string }
export interface Still { cells?: StillCell[]; dots?: StillDot[]; outline?: Ring[][]; focus: Ring[][]; letters?: { at: [number, number]; text: string; color: string }[]; maxZoom: number; what: string }

const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const TILE = 256;

/** The part of the world that shows the focus; the whole world once where it reaches round it, not two halves of it. */
export function stillFrame(focus: Ring[][], width: number, height: number, maxZoom: number): Frame {
  const rings = focus.flat().filter((r) => r.length);
  if (!rings.length) rings.push([[-170, -55], [178, 72]]);
  const f = frameOf(rings, westOf(rings), maxZoom, width, height);
  if (TILE * 2 ** f.z >= f.w) return f;
  const w = TILE * 2 ** Math.max(1, Math.ceil(Math.log2(f.w / TILE))), h = Math.round(w * 0.56);
  return { z: Math.log2(w / TILE), w, h, x: Math.round(-w / 2 + ((11 + 180) / 360) * w), y: Math.round((w - h) * 0.42) };
}

/** Where a place lies in the picture; null outside it. */
export function spotIn(at: [number, number], f: Frame): [number, number] | null {
  const p = pathOf([[at, at, at]], f).match(/-?[\d.]+/g);
  return p ? [Number(p[0]), Number(p[1])] : null;
}

export function stillSvg(s: Still, f: Frame): string {
  const [land, names] = tileLayers(f), tap = (id: string, title: string, inner: string) => `<g class="st-tap" data-still="${esc(id)}" tabindex="0" role="button" aria-label="${esc(title)}"><title>${esc(title)}</title>${inner}</g>`;
  const cells = (s.cells || []).map((c) => {
    const d = pathOf(c.rings, f);
    if (!d) return "";
    const look = c.line ? `d="${d.replace(/Z/g, "")}" fill="none" stroke="${esc(c.color)}" stroke-opacity="${Math.min(1, c.opacity + 0.3)}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"`
      : `d="${d}" fill="${esc(c.color)}" fill-opacity="${c.opacity}" stroke="${esc(c.color)}" stroke-width="0.8" fill-rule="evenodd"`;
    return `<path data-still="${esc(c.id)}" ${look} />`;
  }).join("");
  const outline = (s.outline || []).map((r) => pathOf(r, f)).filter(Boolean).map((d) => `<path d="${d}" fill="none" stroke="#0b2538" stroke-width="2" pointer-events="none" />`).join("");
  const dots = (s.dots || []).map((d) => { const p = spotIn(d.at, f); return p ? tap(d.id, d.title, `<circle cx="${p[0]}" cy="${p[1]}" r="${d.r}" fill="${esc(d.color)}" fill-opacity="${d.opacity}" stroke="#fff" stroke-width="1.3" />`) : ""; }).join("");
  const letters = (s.letters || []).map((l) => { const p = spotIn(l.at, f); return p ? `<g pointer-events="none"><circle cx="${p[0]}" cy="${p[1]}" r="9" fill="${esc(l.color)}" stroke="#fff" stroke-width="1.5" /><text x="${p[0]}" y="${p[1] + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">${esc(l.text)}</text></g>` : ""; }).join("");
  return `<svg class="still-map" viewBox="0 0 ${f.w} ${f.h}" preserveAspectRatio="xMidYMid slice" role="group" aria-label="${esc(s.what)}"><g class="mini-land"></g>${land}<g class="st-cells">${cells}</g>${outline}<g pointer-events="none">${names}</g><g class="mini-names" pointer-events="none"></g>${dots}${letters}</svg>`;
}

export const STILL_NOTE = "A still map: this browser lacks the WebGL graphics that moving and zooming need.";

/** Draws the picture in `el`. `pick`: what a click or Enter on a basin or place does. */
export function drawStill(el: HTMLElement, s: Still, pick?: (id: string) => void): void {
  const f = stillFrame(s.focus, Math.max(200, el.clientWidth), Math.max(200, el.clientHeight), s.maxZoom);
  el.innerHTML = `${stillSvg(s, f)}<p class="still-note">${STILL_NOTE} © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors and others, <a href="https://maps.eox.at">EOX</a></p>`;
  el.classList.add("is-still");
  landWhenBare(el, f);
  const svg = el.querySelector("svg")!, go = (e: Event) => { const t = (e.target as Element).closest<SVGElement>("[data-still]"); if (t && pick) { e.preventDefault(); pick(String(t.dataset.still)); } };
  svg.addEventListener("click", go);
  svg.addEventListener("keydown", (e) => { if ((e as KeyboardEvent).key === "Enter" || (e as KeyboardEvent).key === " ") go(e); });
}
