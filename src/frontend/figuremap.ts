// 2026-12-12: "Digitise a published map": turn the locality symbols on a figure (a map from a paper, a sketch map)
// into cited points in Your localities. Written from the owner's description of a feature in another atlas; no
// code copied. This file is the maths, pure and unit-tested in tests/figuremap.test.mts; figurepanel.ts is the
// screen. The figure never leaves the browser: only the points (with their citation) do, when the user exports.
//
// Alignment maps figure pixels (x right, y down) to longitude/latitude. Three or more alignment points fit an
// affine transform by least squares (handles shifted, scaled, rotated and sheared figures drawn on a
// latitude/longitude grid); two points, or two longitude and two latitude tick marks, fit a grid without rotation.
// Points are computed from the figure's own pixels, never read off the web map, so the map's projection does
// not bend them.

export interface Pair { px: number; py: number; lon: number; lat: number }
export interface Tick { axis: "lon" | "lat"; p: number; value: number } // p: x for longitude ticks, y for latitude ticks

export interface Fit {
  kind: "affine" | "grid" | "curved";
  // lon = a*px + b*py + c ; lat = d*px + e*py + f (for "curved": the plain affine fit, kept for reference)
  a: number; b: number; c: number; d: number; e: number; f: number;
  // "curved" (2026-12-12, phase 3): second-order polynomial in centred, scaled pixels u, v:
  // lon = q[0] + q[1]u + q[2]v + q[3]u^2 + q[4]uv + q[5]v^2 ; lat = q[6..11] likewise
  q?: number[]; mx?: number; my?: number; sc?: number;
  residualsKm: number[]; // per alignment point (empty for ticks)
  rmsKm: number;
  looKm?: number; // leave-one-out error: each point predicted from the others (how well the fit generalises)
}

const R = 6371.0088;

export function haversineKm(lon1: number, lat1: number, lon2: number, lat2: number): number {
  const rad = Math.PI / 180;
  const h = Math.sin((lat2 - lat1) * rad / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin((lon2 - lon1) * rad / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function solve3(m: number[][], v: number[]): number[] | null {
  // Cramer's rule on a 3x3 system
  const det = (x: number[][]) => x[0][0] * (x[1][1] * x[2][2] - x[1][2] * x[2][1]) - x[0][1] * (x[1][0] * x[2][2] - x[1][2] * x[2][0])
    + x[0][2] * (x[1][0] * x[2][1] - x[1][1] * x[2][0]);
  const d = det(m);
  if (!Number.isFinite(d) || Math.abs(d) < 1e-12) return null;
  const out: number[] = [];
  for (let k = 0; k < 3; k++) {
    const mk = m.map((row, i) => row.map((val, j) => (j === k ? v[i] : val)));
    out.push(det(mk) / d);
  }
  return out;
}

export function toLonLat(fit: Fit, px: number, py: number): [number, number] {
  if (fit.kind === "curved" && fit.q) {
    const t = terms((px - (fit.mx || 0)) / (fit.sc || 1), (py - (fit.my || 0)) / (fit.sc || 1));
    let lon = 0, lat = 0;
    for (let k = 0; k < 6; k++) { lon += fit.q[k] * t[k]; lat += fit.q[6 + k] * t[k]; }
    return [lon, lat];
  }
  return [fit.a * px + fit.b * py + fit.c, fit.d * px + fit.e * py + fit.f];
}

function terms(u: number, v: number): number[] {
  return [1, u, v, u * u, u * v, v * v];
}

/** Solve A x = b (n x n) by Gaussian elimination with partial pivoting; null when singular. */
export function solveLinear(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((row, i) => row[n] / row[i]);
}

/** Second-order polynomial fit from 6+ alignment points (figures drawn in a curved projection). */
export function fitCurved(pairs: Pair[]): Fit | null {
  if (pairs.length < 6) return null;
  const mx = pairs.reduce((s, p) => s + p.px, 0) / pairs.length;
  const my = pairs.reduce((s, p) => s + p.py, 0) / pairs.length;
  const sc = Math.max(1, ...pairs.map((p) => Math.max(Math.abs(p.px - mx), Math.abs(p.py - my))));
  const T = pairs.map((p) => terms((p.px - mx) / sc, (p.py - my) / sc));
  const A = Array.from({ length: 6 }, (_, i) => Array.from({ length: 6 }, (_, j) => T.reduce((s, t) => s + t[i] * t[j], 0)));
  const bl = Array.from({ length: 6 }, (_, i) => T.reduce((s, t, k) => s + t[i] * pairs[k].lon, 0));
  const bt = Array.from({ length: 6 }, (_, i) => T.reduce((s, t, k) => s + t[i] * pairs[k].lat, 0));
  const ql = solveLinear(A, bl);
  const qt = solveLinear(A, bt);
  const aff = fitAffine(pairs);
  if (!ql || !qt || !aff) return null;
  const fit: Fit = { kind: "curved", a: aff.a, b: aff.b, c: aff.c, d: aff.d, e: aff.e, f: aff.f, q: [...ql, ...qt], mx, my, sc,
    residualsKm: [], rmsKm: 0 };
  return withResiduals(fit, pairs);
}

/** Leave-one-out error in km: each point predicted by a fit made without it. */
export function leaveOneOutKm(pairs: Pair[], fitter: (p: Pair[]) => Fit | null): number {
  const errs: number[] = [];
  pairs.forEach((p, i) => {
    const f = fitter(pairs.filter((_, k) => k !== i));
    if (!f) return;
    const [lon, lat] = toLonLat(f, p.px, p.py);
    errs.push(haversineKm(lon, lat, p.lon, p.lat));
  });
  return errs.length ? Math.sqrt(errs.reduce((s, e) => s + e * e, 0) / errs.length) : Infinity;
}

function withResiduals(fit: Fit, pairs: Pair[]): Fit {
  const res = pairs.map((p) => { const [lon, lat] = toLonLat(fit, p.px, p.py); return haversineKm(lon, lat, p.lon, p.lat); });
  fit.residualsKm = res;
  fit.rmsKm = res.length ? Math.sqrt(res.reduce((s, r) => s + r * r, 0) / res.length) : 0;
  return fit;
}

/** Least-squares affine fit from 3+ alignment points (null when they lie on one line). */
export function fitAffine(pairs: Pair[]): Fit | null {
  if (pairs.length < 3) return null;
  // centre the pixels for numerical stability
  const mx = pairs.reduce((s, p) => s + p.px, 0) / pairs.length;
  const my = pairs.reduce((s, p) => s + p.py, 0) / pairs.length;
  let sxx = 0, sxy = 0, syy = 0, sx = 0, sy = 0;
  const n = pairs.length;
  const bx = [0, 0, 0], by = [0, 0, 0];
  for (const p of pairs) {
    const x = p.px - mx, y = p.py - my;
    sxx += x * x; sxy += x * y; syy += y * y; sx += x; sy += y;
    bx[0] += x * p.lon; bx[1] += y * p.lon; bx[2] += p.lon;
    by[0] += x * p.lat; by[1] += y * p.lat; by[2] += p.lat;
  }
  const M = [[sxx, sxy, sx], [sxy, syy, sy], [sx, sy, n]];
  const u = solve3(M, bx);
  const w = solve3(M, by);
  if (!u || !w) return null;
  // undo the centring: lon = u0*(px-mx) + u1*(py-my) + u2
  const fit: Fit = { kind: "affine", a: u[0], b: u[1], c: u[2] - u[0] * mx - u[1] * my,
    d: w[0], e: w[1], f: w[2] - w[0] * mx - w[1] * my, residualsKm: [], rmsKm: 0 };
  return withResiduals(fit, pairs);
}

/** A grid without rotation from two longitude and two latitude values at known pixel positions. */
export function fitGrid(x1: number, lon1: number, x2: number, lon2: number, y1: number, lat1: number, y2: number, lat2: number): Fit | null {
  if (Math.abs(x2 - x1) < 2 || Math.abs(y2 - y1) < 2 || lon1 === lon2 || lat1 === lat2) return null;
  const a = (lon2 - lon1) / (x2 - x1);
  const e = (lat2 - lat1) / (y2 - y1);
  return { kind: "grid", a, b: 0, c: lon1 - a * x1, d: 0, e, f: lat1 - e * y1, residualsKm: [], rmsKm: 0 };
}

/** Two longitude ticks and two latitude ticks. */
export function fitTicks(ticks: Tick[]): Fit | null {
  const lon = ticks.filter((t) => t.axis === "lon");
  const lat = ticks.filter((t) => t.axis === "lat");
  if (lon.length < 2 || lat.length < 2) return null;
  return fitGrid(lon[0].p, lon[0].value, lon[1].p, lon[1].value, lat[0].p, lat[0].value, lat[1].p, lat[1].value);
}

/** The best fit for what the user gave: 3+ points, else ticks, else 2 points (grid). */
export function bestFit(pairs: Pair[], ticks: Tick[]): Fit | null {
  // 7+ points: a curved fit (projected maps) when it predicts left-out points clearly better than a flat one
  if (pairs.length >= 7) {
    const flat = fitAffine(pairs);
    const curved = fitCurved(pairs);
    if (flat && curved) {
      flat.looKm = leaveOneOutKm(pairs, fitAffine);
      curved.looKm = leaveOneOutKm(pairs, fitCurved);
      return curved.looKm < 0.7 * flat.looKm && flat.looKm > 0.5 ? curved : flat;
    }
  }
  if (pairs.length >= 3) return fitAffine(pairs);
  const t = fitTicks(ticks);
  if (t) return t;
  if (pairs.length === 2) {
    const [p, q] = pairs;
    const g = fitGrid(p.px, p.lon, q.px, q.lon, p.py, p.lat, q.py, q.lat);
    return g ? withResiduals(g, pairs) : null;
  }
  return null;
}

/** Ground size of one figure pixel at a point, in km (the larger of its two sides). */
export function pixelKm(fit: Fit, px: number, py: number): number {
  const [lon, lat] = toLonLat(fit, px, py);
  const [lon1, lat1] = toLonLat(fit, px + 1, py);
  const [lon2, lat2] = toLonLat(fit, px, py + 1);
  return Math.max(haversineKm(lon, lat, lon1, lat1), haversineKm(lon, lat, lon2, lat2));
}

export const PRECISIONS: { id: string; label: string; km: number }[] = [
  { id: "sketch", label: "Sketch map (about ±25 km)", km: 25 },
  { id: "town", label: "Town-level map (about ±5 km)", km: 5 },
  { id: "detailed", label: "Detailed map (about ±1 km)", km: 1 },
];

/** Uncertainty of a placed point in metres: the map's precision, the alignment's error and the size of one pixel,
 *  added (each can shift the point on its own), rounded up to 100 m. */
export function uncertaintyM(precisionKm: number, rmsKm: number, pixKm: number): number {
  const km = Math.max(0, precisionKm) + Math.max(0, rmsKm) + Math.max(0, pixKm);
  return Math.max(100, Math.ceil(km * 10) * 100);
}

/** Corners of the figure on the map (top-left, top-right, bottom-right, bottom-left), for an image overlay. */
export function corners(fit: Fit, w: number, h: number): [number, number][] {
  return [toLonLat(fit, 0, 0), toLonLat(fit, w, 0), toLonLat(fit, w, h), toLonLat(fit, 0, h)];
}

/** Make near-white paper transparent in RGBA pixel data (in place): blends the figure into the map below. */
export function paperToAlpha(data: Uint8ClampedArray, threshold = 235): Uint8ClampedArray {
  for (let i = 0; i < data.length; i += 4) {
    const lo = Math.min(data[i], data[i + 1], data[i + 2]);
    if (lo >= threshold) data[i + 3] = 0;
    else if (lo >= threshold - 30) data[i + 3] = Math.min(data[i + 3], Math.round(255 * (threshold - lo) / 30));
  }
  return data;
}

export interface Mark { x: number; y: number; sp: number; doubt?: boolean; why?: string; // figure pixels; species 1..9; doubtful finds
  label?: [number, number, number, number]; // box of the text beside it (figure pixels), when it has one
  loc?: string; // that text, read by text recognition and checked or edited by the user
}

/** The placed points as a table for Your localities (tab-separated, with a header row). */
export function marksToTable(marks: Mark[], names: string[], fit: Fit, precisionKm: number, citation: string, how: string,
  written: string[] = []): string {
  const withLoc = marks.some((m) => m.loc && m.loc.trim());
  const head = ["species", "decimalLatitude", "decimalLongitude", ...(withLoc ? ["locality"] : []), "coordinateUncertaintyInMeters", "associatedReferences", "georeferenceProtocol", "notes"];
  const clean = (s: string) => String(s || "").replace(/[\t\r\n]+/g, " ").trim();
  const lines = [head.join("\t")];
  marks.forEach((m, i) => {
    const [lon, lat] = toLonLat(fit, m.x, m.y);
    const unc = uncertaintyM(precisionKm, fit.rmsKm, pixelKm(fit, m.x, m.y));
    const w = (written[m.sp - 1] || "").trim();
    const asWritten = w && w !== (names[m.sp - 1] || "").trim() ? `; species written as ${w} on the figure` : ""; // 2026-12-13
    const note = `figure mark ${i + 1} at pixel ${Math.round(m.x)}, ${Math.round(m.y)}${m.loc && m.loc.trim() ? "; locality as labelled on the figure" : ""}${asWritten}`;
    lines.push([clean(names[m.sp - 1] || `Species ${m.sp}`), lat.toFixed(5), lon.toFixed(5), ...(withLoc ? [clean(m.loc || "")] : []), String(unc), clean(citation),
      clean(how), note].join("\t"));
  });
  return lines.join("\n") + "\n";
}

export function howText(fit: Fit, precisionLabel: string, n: number): string {
  const err = `typical error ±${fit.rmsKm < 1 ? fit.rmsKm.toFixed(2) : fit.rmsKm.toFixed(1)} km`;
  const by = fit.kind === "curved" ? `${n} alignment points with a curved fit for a projected map (${err})`
    : fit.kind === "affine" ? `${n} alignment points (${err})`
    : n >= 2 ? `${n} alignment points without rotation` : "tick marks on the figure's edge";
  return `Placed from a published map with basinmap.org: figure aligned by ${by}; ${precisionLabel.toLowerCase()}`;
}
