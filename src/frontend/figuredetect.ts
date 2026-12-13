// 2026-12-12: find locality symbols on a figure ("Digitise a published map", phase 2). Pure functions on RGBA pixel
// data, unit-tested in tests/figuredetect.test.mts; figurepanel.ts runs them on the figure in the browser (nothing
// is uploaded). Written from a description of the wanted behaviour; no code copied.
//
// Ink (dark or coloured pixels) is split into connected pieces. Each piece of symbol size is described by its
// box, how much of the box it fills with its holes closed (square ~1, circle ~0.8, triangle or diamond ~0.5),
// whether it is filled or drawn as an outline (a white symbol), its colour and where its weight sits (a triangle
// pointing up is heavier at the bottom). Letters are recognised by their neighbours: a piece with two or more pieces
// of similar height beside it on one line is part of a word. Lines, borders and scale bars are too long or too thin.
// Two touching symbols are offered as two doubtful marks. Doubtful marks are for the user to check.

export interface Piece {
  id: number;
  x0: number; y0: number; x1: number; y1: number; // inclusive box
  area: number; holes: number;
  cx: number; cy: number; // centre of weight of the ink
  r: number; g: number; b: number; // mean colour of the ink
}

export interface Desc extends Piece {
  w: number; h: number;
  solid: number; // (ink + enclosed holes) / box area
  filled: boolean; // mostly ink, not an outline
  shape: string; // square | circle | triangle | triangle-down | diamond | other
  colour: string; // black | grey | red | orange | yellow | green | cyan | blue | purple | pink
  words: number; // pieces of similar height beside it on its line
  chain: number; // pieces in its chain of such neighbours (3+ = a word, or a symbol with its label)
  labelled: boolean; // a run of text starts just to its right (a place label, or a legend entry)
  apart: boolean; // its gap to its chain is clearly wider than the letter spacing in that chain (a symbol and its label)
  legend: boolean; // labelled and inside a framed box: a legend entry, not a locality
}

export interface Found { x: number; y: number; group: number; doubt: boolean; why: string; label?: Box }
export type Box = [number, number, number, number]; // x0, y0, x1, y1 in analysed pixels
export interface LegendEntry { box: Box; label: Box; group: number } // a legend symbol, its text, and the kind it matches (0: none found)
export interface Group { key: string; label: string; count: number }

export const DEFAULTS = { minSide: 5, maxSide: 60, maxAspect: 1.3, minArea: 12 };

/** 1 where a pixel is ink: dark, or clearly coloured, and not transparent. */
export function inkMask(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number): Uint8Array {
  const m = new Uint8Array(w * h);
  for (let i = 0, p = 0; i < m.length; i++, p += 4) {
    if (rgba[p + 3] < 128) continue;
    const r = rgba[p], g = rgba[p + 1], b = rgba[p + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    if (lum < 150 || sat > 80) m[i] = 1;
  }
  return m;
}

/** 8-connected pieces of ink. ``labels`` holds each pixel's piece id (0 = paper). */
export function pieces(mask: Uint8Array, rgba: Uint8ClampedArray | Uint8Array, w: number, h: number): { labels: Int32Array; list: Piece[] } {
  const labels = new Int32Array(w * h);
  const list: Piece[] = [];
  const stack = new Int32Array(w * h);
  let next = 0;
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || labels[start]) continue;
    next++;
    const pc: Piece = { id: next, x0: w, y0: h, x1: -1, y1: -1, area: 0, holes: 0, cx: 0, cy: 0, r: 0, g: 0, b: 0 };
    let top = 0;
    stack[top++] = start;
    labels[start] = next;
    while (top) {
      const i = stack[--top];
      const x = i % w, y = (i - x) / w;
      pc.area++; pc.cx += x; pc.cy += y;
      pc.r += rgba[i * 4]; pc.g += rgba[i * 4 + 1]; pc.b += rgba[i * 4 + 2];
      if (x < pc.x0) pc.x0 = x; if (x > pc.x1) pc.x1 = x; if (y < pc.y0) pc.y0 = y; if (y > pc.y1) pc.y1 = y;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          if ((dx || dy) && xx >= 0 && xx < w) {
            const j = yy * w + xx;
            if (mask[j] && !labels[j]) { labels[j] = next; stack[top++] = j; }
          }
        }
      }
    }
    pc.cx /= pc.area; pc.cy /= pc.area; pc.r /= pc.area; pc.g /= pc.area; pc.b /= pc.area;
    list.push(pc);
  }
  return { labels, list };
}

/** Paper enclosed by a piece (inside its outline), counted by flooding its box from the edges. */
export function holesOf(pc: Piece, labels: Int32Array, w: number): number {
  const bw = pc.x1 - pc.x0 + 3, bh = pc.y1 - pc.y0 + 3; // one pixel of margin all round
  const seen = new Uint8Array(bw * bh);
  const isInk = (bx: number, by: number) => {
    const x = pc.x0 - 1 + bx, y = pc.y0 - 1 + by;
    if (x < 0 || y < 0 || x >= w) return false;
    const j = y * w + x;
    return j < labels.length && labels[j] === pc.id;
  };
  const stack: number[] = [0];
  seen[0] = 1;
  let outside = 0;
  while (stack.length) {
    const k = stack.pop()!;
    outside++;
    const bx = k % bw, by = (k - bx) / bw;
    const nb = [[bx - 1, by], [bx + 1, by], [bx, by - 1], [bx, by + 1]];
    for (const [nx, ny] of nb) {
      if (nx < 0 || ny < 0 || nx >= bw || ny >= bh) continue;
      const q = ny * bw + nx;
      if (seen[q] || isInk(nx, ny)) continue;
      seen[q] = 1;
      stack.push(q);
    }
  }
  return Math.max(0, bw * bh - outside - pc.area);
}

function colourName(r: number, g: number, b: number): string {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx - mn;
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  if (sat < 50) return lum < 100 ? "black" : "grey";
  let hue = 0;
  if (mx === r) hue = ((g - b) / sat) * 60; else if (mx === g) hue = (2 + (b - r) / sat) * 60; else hue = (4 + (r - g) / sat) * 60;
  if (hue < 0) hue += 360;
  if (hue < 15 || hue >= 330) return lum > 170 ? "pink" : "red";
  if (hue < 40) return "orange";
  if (hue < 70) return "yellow";
  if (hue < 160) return "green";
  if (hue < 200) return "cyan";
  if (hue < 260) return "blue";
  return hue < 300 ? "purple" : "pink";
}

export function shapeOf(solid: number, cyRel: number): string {
  if (solid >= 0.86) return "square";
  if (solid >= 0.66) return "circle";
  if (solid >= 0.38) return cyRel > 0.555 ? "triangle" : cyRel < 0.445 ? "triangle-down" : "diamond";
  return "other";
}

export const SHAPE_NAMES: Record<string, string> = {
  square: "square", circle: "circle", triangle: "triangle", "triangle-down": "triangle pointing down", diamond: "diamond", other: "symbol",
};

/** Describe every piece of symbol size (pieces too small, too big or too long are left out). */
export function describe(list: Piece[], labels: Int32Array, w: number, o = DEFAULTS): Desc[] {
  const out: Desc[] = [];
  for (const pc of list) {
    const bw = pc.x1 - pc.x0 + 1, bh = pc.y1 - pc.y0 + 1;
    if (pc.area < o.minArea || Math.max(bw, bh) > o.maxSide * 2.5 || Math.min(bw, bh) < o.minSide) continue;
    const holes = holesOf(pc, labels, w);
    const solid = (pc.area + holes) / (bw * bh);
    // weight of the closed shape (outline symbols: use the box's ink rows) relative to the box
    const cyRel = (pc.cy - pc.y0 + 0.5) / bh;
    out.push({ ...pc, holes, w: bw, h: bh, solid, filled: pc.area / Math.max(1, pc.area + holes) >= 0.7,
      shape: shapeOf(solid, cyRel), colour: colourName(pc.r, pc.g, pc.b), words: 0, chain: 1, labelled: false, legend: false, apart: false });
  }
  // letters: pieces of similar height side by side on one line form chains. Inside a chain of three or more they
  // are a word; the piece at either end may be a symbol with its label beside it (decided by findAll / findLike).
  // Thin letters such as l and i count as neighbours too, though they are never symbols.
  const near = list.filter((pc) => pc.area >= 3 && Math.max(pc.x1 - pc.x0, pc.y1 - pc.y0) < o.maxSide * 2)
    .map((pc) => ({ id: pc.id, x0: pc.x0, x1: pc.x1, y0: pc.y0, y1: pc.y1, h: pc.y1 - pc.y0 + 1 }));
  const adj = new Map<number, number[]>();
  const gapOf = new Map<string, number>();
  const nearOf = (d: { x0: number; x1: number; y0: number; y1: number; h: number; id: number }) => {
    const out2: number[] = [];
    for (const e of near) {
      if (e.id === d.id) continue;
      const hr = e.h / d.h;
      if (hr < 0.55 || hr > 1.8) continue;
      const overlap = Math.min(d.y1, e.y1) - Math.max(d.y0, e.y0);
      if (overlap < 0.5 * Math.min(d.h, e.h)) continue;
      const gap = e.x0 > d.x1 ? e.x0 - d.x1 : d.x0 > e.x1 ? d.x0 - e.x1 : 0;
      if (gap <= 0.8 * Math.max(d.h, e.h)) { out2.push(e.id); gapOf.set(`${d.id}|${e.id}`, gap); }
    }
    return out2;
  };
  for (const e of near) adj.set(e.id, nearOf(e));
  const chainSize = new Map<number, number>();
  const chainGap = new Map<number, number>(); // typical (median) gap between neighbours in each piece's chain
  for (const e of near) {
    if (chainSize.has(e.id)) continue;
    const seen = new Set<number>([e.id]);
    const todo = [e.id];
    while (todo.length) for (const k of adj.get(todo.pop()!) || []) if (!seen.has(k)) { seen.add(k); todo.push(k); }
    const gaps: number[] = [];
    for (const k of seen) for (const n of adj.get(k) || []) if (k < n) gaps.push(gapOf.get(`${k}|${n}`) ?? 0);
    gaps.sort((a, b) => a - b);
    const med = gaps.length ? gaps[Math.floor(gaps.length / 2)] : 0;
    for (const k of seen) { chainSize.set(k, seen.size); chainGap.set(k, med); }
  }
  for (const d of out) {
    const nb = adj.get(d.id) || [];
    d.words = nb.length;
    d.chain = chainSize.get(d.id) || 1;
    const myGap = nb.length ? Math.min(...nb.map((n) => gapOf.get(`${d.id}|${n}`) ?? 0)) : 0;
    const med = chainGap.get(d.id) || 0;
    d.apart = nb.length === 1 && myGap >= Math.max(1.3 * med, med + 2);
  }
  // labels: a chain of three or more text pieces starting within 2.5 heights to the right, on the same line
  const textStarts = near.filter((e) => (chainSize.get(e.id) || 1) >= 3);
  // frames: thin rectangles (a legend box), not the figure's own border
  const total = labels.length;
  const frames = list.filter((pc) => {
    const fw = pc.x1 - pc.x0 + 1, fh = pc.y1 - pc.y0 + 1;
    if (fw < 60 || fh < 40 || pc.area / (fw * fh) >= 0.12 || fw * fh >= 0.5 * total) return false;
    // a box: ink all along its four sides, within 3 pixels of each edge (a long diagonal line or a river is not)
    let on = 0, n = 0;
    const hit = (pts: [number, number][]) => { n++; if (pts.some(([x, y]) => labels[y * w + x] === pc.id)) on++; };
    for (let x = pc.x0; x <= pc.x1; x += 3) {
      hit([0, 1, 2].map((k) => [x, pc.y0 + k] as [number, number]));
      hit([0, 1, 2].map((k) => [x, pc.y1 - k] as [number, number]));
    }
    for (let y = pc.y0; y <= pc.y1; y += 3) {
      hit([0, 1, 2].map((k) => [pc.x0 + k, y] as [number, number]));
      hit([0, 1, 2].map((k) => [pc.x1 - k, y] as [number, number]));
    }
    return n > 0 && on / n >= 0.85;
  });
  for (const d of out) {
    d.labelled = textStarts.some((e) => e.id !== d.id && e.x0 > d.x1 && e.x0 - d.x1 <= 2.5 * d.h
      && Math.min(d.y1, e.y1) - Math.max(d.y0, e.y0) >= 0.4 * Math.min(d.h, e.h) && !(chainSize.get(d.id) === chainSize.get(e.id) && d.words >= 2));
    d.legend = d.labelled && frames.some((f) => f.id !== d.id && d.x0 > f.x0 && d.x1 < f.x1 && d.y0 > f.y0 && d.y1 < f.y1);
  }
  return out;
}

/** Inside a word (two or more neighbours in a chain of three or more): never a symbol. */
function inWord(d: Desc): boolean {
  return d.chain >= 3 && d.words >= 2;
}

/** Touching text: a word's end letter, a two-letter word, or a symbol with its label just beside it. */
function nextToText(d: Desc): boolean {
  return d.words >= 1;
}

function isSymbolSized(d: Desc, o = DEFAULTS): boolean {
  const asp = Math.max(d.w, d.h) / Math.min(d.w, d.h);
  return d.w >= o.minSide && d.h >= o.minSide && d.w <= o.maxSide && d.h <= o.maxSide && asp <= o.maxAspect;
}

function colourDist(a: Desc, b: Desc): number {
  return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
}

/** Is a piece like the clicked one: same fill, nearly the same shape, size and colour; (match, doubtful). */
export function likeness(t: Desc, d: Desc): { match: boolean; doubt: boolean } {
  if (d.filled !== t.filled) return { match: false, doubt: false };
  const ds = Math.abs(d.solid - t.solid);
  const sw = d.w / t.w, sh = d.h / t.h;
  const cd = colourDist(t, d);
  if (ds > 0.13 || sw < 0.65 || sw > 1.5 || sh < 0.65 || sh > 1.5 || cd > (t.filled ? 80 : 110)) return { match: false, doubt: false };
  if (d.shape !== t.shape && ds > 0.06) return { match: false, doubt: false };
  return { match: true, doubt: ds > 0.08 || sw < 0.78 || sw > 1.28 || sh < 0.78 || sh > 1.28 || cd > 55 };
}

/** The piece under a click (within ``pad`` pixels), or null. */
export function pieceAt(descs: Desc[], x: number, y: number, pad = 3): Desc | null {
  let best: Desc | null = null, bestD = Infinity;
  for (const d of descs) {
    if (x < d.x0 - pad || x > d.x1 + pad || y < d.y0 - pad || y > d.y1 + pad) continue;
    const dist = Math.hypot(d.cx - x, d.cy - y);
    if (dist < bestD) { best = d; bestD = dist; }
  }
  return best;
}

function centre(d: Desc): [number, number] {
  return [(d.x0 + d.x1) / 2, (d.y0 + d.y1) / 2];
}

/** Two touching symbols of a known size: two marks at the halves of a long piece (doubtful). */
function splitPair(d: Desc, typical: Desc): [number, number][] | null {
  const long = Math.max(d.w, d.h), short = Math.min(d.w, d.h);
  const t = Math.max(typical.w, typical.h);
  if (long / short < 1.75 || long / short > 2.6 || short < 0.75 * t || short > 1.3 * t || d.filled !== typical.filled) return null;
  if (colourDist(d, typical) > 90) return null;
  // two touching squares fill their joint box like one square, two circles like one circle (pi/4), and so on
  if (Math.abs(d.solid - typical.solid) > 0.14) return null;
  if (d.w >= d.h) { const q = d.w / 4; return [[d.x0 + q, (d.y0 + d.y1) / 2], [d.x1 - q, (d.y0 + d.y1) / 2]]; }
  const q = d.h / 4;
  return [[(d.x0 + d.x1) / 2, d.y0 + q], [(d.x0 + d.x1) / 2, d.y1 - q]];
}

/** Every piece like ``t`` (the clicked symbol), with touching pairs split; ``group`` is given by the caller. */
export function findLike(t: Desc, descs: Desc[], group: number): Found[] {
  const out: Found[] = [];
  for (const d of descs) {
    if ((inWord(d) || d.legend) && d !== t) continue; // part of a word, or the legend
    if (isSymbolSized(d)) {
      const l = likeness(t, d);
      if (l.match) {
        const [x, y] = centre(d);
        const text = (d.words >= 1 || d.labelled) && d !== t;
        out.push({ x, y, group, doubt: l.doubt || text, why: l.doubt ? "a little different from the one clicked" : text ? "next to text" : "" });
      }
    } else {
      const two = splitPair(d, t);
      if (two) for (const [x, y] of two) out.push({ x, y, group, doubt: true, why: "two touching symbols?" });
    }
  }
  return out;
}

export function groupKey(d: Desc): string {
  const size = Math.round(Math.log2(Math.max(d.w, d.h)) * 3);
  return `${d.filled ? "filled" : "open"}|${d.shape}|${d.colour}|${size}`;
}

export function groupLabel(d: Desc): string {
  const fill = d.filled ? (d.colour === "black" ? "black" : d.colour) : (d.colour === "black" || d.colour === "grey" ? "white" : `open ${d.colour}`);
  return `${fill} ${SHAPE_NAMES[d.shape] || "symbol"}s`;
}

/** The run of text starting just right of a symbol: pieces on its line, joined while the gaps stay word-sized. */
export function labelBox(descs: Desc[], d: Desc): Box | null {
  const cy = (d.y0 + d.y1) / 2, h = d.h;
  const line = descs.filter((e) => e.id !== d.id && e.x0 > d.x1 && e.h <= 2.5 * h && e.w <= 8 * h
    && Math.abs((e.y0 + e.y1) / 2 - cy) <= 0.75 * h).sort((a, b) => a.x0 - b.x0);
  if (!line.length || line[0].x0 - d.x1 > 2.5 * h) return null;
  let x1 = line[0].x1, y0 = line[0].y0, y1 = line[0].y1;
  const lh = Math.max(4, line[0].h);
  for (const e of line.slice(1)) {
    if (e.x0 - x1 > 1.6 * Math.max(lh, e.h)) break; // a wider gap ends the label
    x1 = Math.max(x1, e.x1); y0 = Math.min(y0, e.y0); y1 = Math.max(y1, e.y1);
  }
  const pad = Math.max(2, Math.round(0.35 * (y1 - y0)));
  return [line[0].x0 - pad, y0 - pad, x1 + pad, y1 + pad];
}

/** Every symbol, sorted into groups by fill, shape, colour and size (largest group first). */
export function findAll(descs: Desc[]): { found: Found[]; groups: Group[]; legend: number; entries: LegendEntry[] } {
  const legendDescs = descs.filter((d) => d.legend && isSymbolSized(d));
  const legend = legendDescs.length;
  const sized = descs.filter((d) => !inWord(d) && !d.legend && isSymbolSized(d) && d.shape !== "other");
  // the end of a chain is a symbol only if its kind also stands alone somewhere on the figure
  const alone = new Set(sized.filter((d) => d.words === 0 && !d.labelled).map((d) => groupKey(d)));
  const aloneNear = (d: Desc) => { const [f, sh, c, z] = groupKey(d).split("|"); return [-1, 0, 1].some((dz) => alone.has(`${f}|${sh}|${c}|${Number(z) + dz}`)); };
  // a piece touching text is a symbol only if it stands apart from that text and its kind also stands alone
  const cands = sized.filter((d) => !nextToText(d) || (aloneNear(d) && (d.apart || d.chain < 3)));
  const byKey = new Map<string, Desc[]>();
  for (const d of cands) {
    const k = groupKey(d);
    if (!byKey.has(k)) byKey.set(k, []);
    byKey.get(k)!.push(d);
  }
  // merge size neighbours of the same kind (one size step apart): print sizes wobble
  const keys = [...byKey.keys()].sort((a, b) => byKey.get(b)!.length - byKey.get(a)!.length);
  for (const k of keys) {
    if (!byKey.has(k)) continue;
    const [f, s, c, z] = k.split("|");
    for (const dz of [-1, 1]) {
      const k2 = `${f}|${s}|${c}|${Number(z) + dz}`;
      if (byKey.has(k2) && byKey.get(k2)!.length <= byKey.get(k)!.length) { byKey.get(k)!.push(...byKey.get(k2)!); byKey.delete(k2); }
    }
  }
  const ordered = [...byKey.entries()].sort((a, b) => b[1].length - a[1].length);
  const found: Found[] = [];
  const groups: Group[] = [];
  ordered.forEach(([k, list], gi) => {
    groups.push({ key: k, label: groupLabel(list[0]), count: list.length });
    for (const d of list) {
      const [x, y] = centre(d);
      const text = d.words >= 1 || d.labelled;
      const label = d.labelled ? labelBox(descs, d) : null;
      found.push({ x, y, group: gi + 1, doubt: text || list.length === 1, why: text ? "next to text" : list.length === 1 ? "the only one of its kind" : "",
        ...(label ? { label } : {}) });
    }
  });
  // touching pairs of a known kind
  for (const d of descs) {
    if (inWord(d) || d.legend || isSymbolSized(d)) continue;
    for (let gi = 0; gi < ordered.length; gi++) {
      const two = splitPair(d, ordered[gi][1][0]);
      if (two) { for (const [x, y] of two) found.push({ x, y, group: gi + 1, doubt: true, why: "two touching symbols?" }); groups[gi].count += 2; break; }
    }
  }
  // legend entries: the kind each legend symbol stands for (same fill, shape and colour; size within one step)
  const entries: LegendEntry[] = [];
  for (const d of legendDescs) {
    const label = labelBox(descs, d);
    if (!label) continue;
    const [f, sh, c, z] = groupKey(d).split("|");
    let group = 0;
    for (let dz = 0; dz <= 2 && !group; dz++) {
      const gi = ordered.findIndex(([k]) => { const [f2, s2, c2, z2] = k.split("|"); return f2 === f && s2 === sh && c2 === c && Math.abs(Number(z2) - Number(z)) === dz; });
      if (gi >= 0) group = gi + 1;
    }
    entries.push({ box: [d.x0, d.y0, d.x1, d.y1], label, group });
  }
  // the first letter of a legend label can pass for a symbol: drop entries that sit inside another entry's label
  const inside = (b: Box, l: Box) => b[0] >= l[0] && b[2] <= l[2] && b[1] >= l[1] && b[3] <= l[3];
  const kept = entries.filter((e) => !entries.some((o) => o !== e && inside(e.box, o.label)));
  return { found, groups, legend: kept.length, entries: kept };
}

/** Text recognition output tidied into a one-line label (species names and place names). */
export function cleanLabel(text: string): string {
  const first = String(text || "").split(/\r?\n/).map((l) => l.trim()).find((l) => /[A-Za-z]{2}/.test(l)) || "";
  return first.replace(/[|_~`^"“”]+/g, " ").replace(/\s+/g, " ").replace(/^[^A-Za-z0-9(]+|[^A-Za-z0-9).]+$/g, "").replace(/\s+[.,;:]+$/, "").trim().slice(0, 120);
}

/** Drop finds that sit on an existing mark (within ``r`` pixels). */
export function notMarked(found: Found[], marks: { x: number; y: number }[], r = 4): Found[] {
  return found.filter((f) => !marks.some((m) => Math.hypot(m.x - f.x, m.y - f.y) <= r));
}

/** Run everything on an image's pixels (scaled copies: pass the scale back into coordinates yourself). */
export function analyse(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number, o = DEFAULTS): Desc[] {
  const mask = inkMask(rgba, w, h);
  const { labels, list } = pieces(mask, rgba, w, h);
  return describe(list, labels, w, o);
}
