// 2026-12-25: one page of the paper with a name (or a site's coordinates) marked, from "where in the text" in the list window.
// For checking what was read, not a PDF reader. The page is drawn here from the file already open; nothing is sent.
// findOnPage is pure and unit-tested in tests/pageview.test.mts.

interface Piece { str?: string; width?: number; height?: number; transform?: number[] }
export interface Span { item: number; from: number; to: number } // letters from..to of one piece of the page's text

export interface Place { page: number; hit: string; near: string; label: string }

const plain = (s: string): string => s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** Where the words stand among the page's pieces of text: the place itself first, then the same words elsewhere on the page. Spaces,
 *  hyphens and line breaks do not count. A name cut by the end of the page is found by its first part. */
export function findOnPage(items: Piece[], hit: string, near = ""): Span[][] {
  let text = "";
  const at: [number, number][] = [];
  (items || []).forEach((it, i) => {
    [...(it.str || "")].reduce((pos, ch) => { for (const c of plain(ch)) { text += c; at.push([i, pos]); } return pos + ch.length; }, 0);
  });
  // code points outside the basic plane are two units in text; at has one entry for each code point
  const chars = [...text];
  const find = (want: string[], from: number): number => {
    for (let i = from; i + want.length <= chars.length; i++) { let k = 0; while (k < want.length && chars[i + k] === want[k]) k++; if (k === want.length) return i; }
    return -1;
  };
  const spans = (from: number, n: number): Span[] => {
    const out: Span[] = [];
    for (const [item, pos] of at.slice(from, from + n)) { const last = out[out.length - 1]; if (last && last.item === item) last.to = pos + 1; else out.push({ item, from: pos, to: pos + 1 }); }
    return out;
  };
  const want = [...plain(hit)];
  if (want.length < 3) return [];
  const starts: number[] = [];
  for (let i = find(want, 0); i >= 0 && starts.length < 60; i = find(want, i + want.length)) starts.push(i);
  if (!starts.length) {
    for (let n = want.length - 1; n >= 3; n--) if (chars.slice(-n).join("") === want.slice(0, n).join("")) return [spans(chars.length - n, n)];
    return [];
  }
  const around = [...plain(near)], block = around.length ? find(around, 0) : -1;
  // the one nearest the middle of the words around it, which are cut evenly on both sides
  const off = (s: number) => Math.abs(s + want.length / 2 - (block + around.length / 2));
  const best = block < 0 ? 0 : starts.reduce((b, s, i) => (off(s) < off(starts[b]) ? i : b), 0);
  return [starts[best], ...starts.filter((_, i) => i !== best)].map((s) => spans(s, want.length));
}

const $ = (id: string): any => (typeof document !== "undefined" ? document.getElementById(id) : null);
let pdf: any = null;
let places: Place[] = [];
let now = 0, turn = 0;
let from: any = null; // the button that opened it: the focus goes back there
let large = false;

export const pageViewOpen = (): boolean => Boolean($("cl-page") && !$("cl-page").classList.contains("hidden"));

export function closePageView(): void {
  turn++;
  $("cl-page")?.classList.add("hidden");
  const cv = $("cl-page-canvas");
  if (cv) { cv.width = 0; cv.height = 0; } // a page drawn finely takes much memory on a phone
  from?.focus?.();
  from = null;
}

/** Shows places[start]; the arrows go through the others. */
export function openPageView(doc: any, list: Place[], start: number, opener: any): void {
  if (!doc || !list.length) return;
  pdf = doc; places = list; now = start; from = opener;
  const box = $("cl-page");
  if (box && !box.dataset.ready) {
    box.dataset.ready = "1";
    box.addEventListener("click", (e: any) => { if (e.target === box) closePageView(); });
    $("cl-page-close").addEventListener("click", closePageView);
    $("cl-page-prev").addEventListener("click", () => { now = Math.max(0, now - 1); void show(); });
    $("cl-page-next").addEventListener("click", () => { now = Math.min(places.length - 1, now + 1); void show(); });
    $("cl-page-size").addEventListener("click", () => { large = !large; void show(); });
  }
  box?.classList.remove("hidden");
  void show();
  $("cl-page-close")?.focus();
}

async function show(): Promise<void> {
  const mine = ++turn, p = places[now], note = $("cl-page-note"), wrap = $("cl-page-wrap"), cv = $("cl-page-canvas");
  $("cl-page-title").textContent = `Page ${p.page} of ${pdf.numPages}`;
  $("cl-page-what").textContent = p.label;
  $("cl-page-prev").disabled = now === 0;
  $("cl-page-next").disabled = now === places.length - 1;
  $("cl-page-count").textContent = places.length > 1 ? `${now + 1} of ${places.length}` : "";
  $("cl-page-prev").hidden = $("cl-page-next").hidden = places.length < 2;
  $("cl-page-size").textContent = large ? "Smaller" : "Larger";
  note.textContent = "Drawing the page…";
  try {
    const page = await pdf.getPage(p.page);
    const base = page.getViewport({ scale: 1 });
    // small print stays readable on a phone: the page is then wider than the screen and scrolls to the mark
    const width = Math.max(wrap.clientWidth, 600) * (large ? 1.7 : 1);
    const css = width / base.width, dpr = Math.min(window.devicePixelRatio || 1, 2);
    const viewport = page.getViewport({ scale: Math.min(css * dpr, Math.sqrt(12e6 / (base.width * base.height))) });
    const fresh = document.createElement("canvas"); // drawn apart, so that two quick clicks do not draw into each other
    fresh.width = Math.round(viewport.width); fresh.height = Math.round(viewport.height);
    const g = fresh.getContext("2d")!;
    g.fillStyle = "#fff"; g.fillRect(0, 0, fresh.width, fresh.height);
    const [content] = await Promise.all([page.getTextContent(), page.render({ canvas: fresh, canvasContext: g, viewport }).promise]);
    if (mine !== turn) return;
    const found = findOnPage(content.items, p.hit, p.near);
    const boxes = found.map((spans) => spans.map((s) => boxOf(content.items[s.item], s, viewport.transform)));
    g.setTransform(1, 0, 0, 1, 0, 0);
    boxes.forEach((list, i) => list.forEach((b) => {
      g.save();
      g.globalCompositeOperation = "multiply";
      g.fillStyle = i ? "#fff3b0" : "#ffd84d";
      g.beginPath(); b.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill();
      if (!i) { g.globalCompositeOperation = "source-over"; g.strokeStyle = "#b45309"; g.lineWidth = Math.max(1.5, viewport.scale); g.stroke(); }
      g.restore();
    }));
    cv.width = fresh.width; cv.height = fresh.height;
    cv.getContext("2d").drawImage(fresh, 0, 0);
    const high = width * (base.height / base.width);
    cv.style.width = `${Math.round(width)}px`; cv.style.height = `${Math.round(high)}px`;
    cv.setAttribute("aria-label", `Page ${p.page} of the paper${boxes.length ? `, ${p.label} marked` : ""}`);
    page.cleanup();
    note.textContent = !boxes.length ? "The words could not be placed on this page, so nothing is marked." : boxes.length > 1 ? `Also here ${boxes.length - 1} more time${boxes.length === 2 ? "" : "s"}, in pale yellow.` : "";
    const [x, y] = boxes[0]?.[0]?.[0] || [0, 0], k = width / fresh.width;
    wrap.scrollTop = Math.max(0, y * k - wrap.clientHeight * 0.4);
    wrap.scrollLeft = Math.max(0, x * k - wrap.clientWidth * 0.3);
  } catch (_e) {
    if (mine === turn) note.textContent = "This page could not be drawn. Open the file in a PDF reader.";
  }
}

/** The corners, on the drawn page, of some letters of one piece of text (also of a turned one). */
export function boxOf(it: Piece, s: Span, v: number[]): [number, number][] {
  const t = it.transform || [1, 0, 0, 1, 0, 0], n = Math.max(1, (it.str || "").length);
  const len = Math.hypot(t[0], t[1]) || 1, up = Math.hypot(t[2], t[3]) || it.height || 10, wide = it.width || 0;
  const point = (along: number, over: number): [number, number] => {
    const x = t[4] + (t[0] / len) * along + (t[2] / up) * over, y = t[5] + (t[1] / len) * along + (t[3] / up) * over;
    return [v[0] * x + v[2] * y + v[4], v[1] * x + v[3] * y + v[5]];
  };
  const a = (wide * s.from) / n - up * 0.06, b = (wide * s.to) / n + up * 0.06;
  return [point(a, up * 0.88), point(b, up * 0.88), point(b, -up * 0.24), point(a, -up * 0.24)];
}
