import { test } from "node:test";
import assert from "node:assert/strict";
import { bestFit, corners, fitAffine, fitTicks, haversineKm, howText, marksToTable, paperToAlpha, pixelKm, toLonLat, uncertaintyM } from "../src/frontend/figuremap.ts";

// A figure 1000 x 800 px covering 14W..6W, 4N..11N on a plain grid: 125 px per degree of longitude,
// 800/7 px per degree of latitude.
const truth = (px: number, py: number) => [-14 + px / 125, 11 - py * 7 / 800];
const pair = (px: number, py: number) => { const [lon, lat] = truth(px, py); return { px, py, lon, lat }; };

test("three or more points recover the figure's grid; errors are near zero", () => {
  const fit = fitAffine([pair(100, 100), pair(900, 150), pair(500, 700), pair(200, 600)])!;
  assert.equal(fit.kind, "affine");
  const [lon, lat] = toLonLat(fit, 625, 400);
  assert.ok(Math.abs(lon - -9) < 1e-9 && Math.abs(lat - 7.5) < 1e-9, `${lon},${lat}`);
  assert.ok(fit.rmsKm < 1e-6);
  assert.equal(fitAffine([pair(0, 0), pair(100, 100), pair(200, 200)]), null, "points on one line");
});

test("a rotated and noisy figure: residuals show which point is off", () => {
  const rot = (px: number, py: number) => { const t = 0.1; return [px * Math.cos(t) - py * Math.sin(t), px * Math.sin(t) + py * Math.cos(t)]; };
  const pts = [[100, 100], [900, 150], [500, 700], [200, 600], [800, 650]].map(([x, y]) => { const [lon, lat] = truth(x, y); const [rx, ry] = rot(x, y); return { px: rx, py: ry, lon, lat }; });
  pts[4].lat += 0.2; // one point clicked ~22 km off
  const fit = fitAffine(pts)!;
  const worst = fit.residualsKm.indexOf(Math.max(...fit.residualsKm));
  assert.equal(worst, 4);
  assert.ok(fit.rmsKm > 5 && fit.rmsKm < 20, String(fit.rmsKm));
});

test("tick marks and two points give a grid", () => {
  const fit = fitTicks([{ axis: "lon", p: 250, value: -12 }, { axis: "lon", p: 750, value: -8 }, { axis: "lat", p: 0, value: 11 }, { axis: "lat", p: 800, value: 4 }])!;
  const [lon, lat] = toLonLat(fit, 625, 400);
  assert.ok(Math.abs(lon - -9) < 1e-9 && Math.abs(lat - 7.5) < 1e-9);
  assert.equal(fitTicks([{ axis: "lon", p: 1, value: 1 }]), null);
  const two = bestFit([pair(100, 100), pair(900, 700)], [])!;
  assert.equal(two.kind, "grid");
  assert.ok(Math.abs(toLonLat(two, 625, 400)[0] - -9) < 1e-9);
  assert.equal(bestFit([pair(1, 1)], []), null);
});

test("uncertainty adds precision, alignment error and pixel size", () => {
  const fit = fitAffine([pair(100, 100), pair(900, 150), pair(500, 700)])!;
  const pk = pixelKm(fit, 500, 400);
  assert.ok(pk > 0.8 && pk < 1.0, String(pk)); // 1/125 degree of longitude at 7.5N is ~0.88 km
  assert.equal(uncertaintyM(25, 0, pk), 26000); // a pixel is ~0.97 km north-south
  assert.equal(uncertaintyM(1, 0.04, 0.01), 1100);
  assert.equal(uncertaintyM(0, 0, 0), 100);
});

test("corners, paper removal and the table for Your localities", () => {
  const fit = fitAffine([pair(0, 0), pair(1000, 0), pair(0, 800)])!;
  const c = corners(fit, 1000, 800);
  assert.ok(Math.abs(c[0][0] - -14) < 1e-9 && Math.abs(c[2][1] - 4) < 1e-9);
  const px = new Uint8ClampedArray([255, 255, 250, 255, 10, 10, 10, 255, 220, 225, 230, 255]);
  paperToAlpha(px);
  assert.deepEqual([px[3], px[7], px[11]], [0, 255, 128]);
  const tsv = marksToTable([{ x: 625, y: 400, sp: 1 }, { x: 125, y: 100, sp: 2 }], ["Callopanchax occidentalis", "Callopanchax\ttoddi"], fit, 5,
    "Van der Zee & Sonnenberg (2011) Bonn zool. Bull. 57, Fig. 1", howText(fit, "Town-level map (about ±5 km)", 3));
  const lines = tsv.trim().split("\n").map((l) => l.split("\t"));
  assert.deepEqual(lines[0], ["species", "decimalLatitude", "decimalLongitude", "coordinateUncertaintyInMeters", "associatedReferences", "georeferenceProtocol", "notes"]);
  assert.deepEqual(lines[1].slice(0, 4), ["Callopanchax occidentalis", "7.50000", "-9.00000", "6000"]);
  assert.equal(lines[2][0], "Callopanchax toddi", "tabs in names cannot break the table");
  assert.match(lines[1][5], /3 alignment points \(typical error ±0.00 km\); town-level map/);
  assert.ok(haversineKm(0, 0, 1, 0) > 111 && haversineKm(0, 0, 1, 0) < 111.4);
});

test("a figure in a Lambert conic projection: the curved fit is chosen and is far closer (phase 3)", async () => {
  const F = await import("../src/frontend/figuremap.ts");
  const rad = Math.PI / 180, p1 = 30 * rad, p2 = 60 * rad, lat0 = 45 * rad, lon0 = 15 * rad;
  const n = Math.log(Math.cos(p1) / Math.cos(p2)) / Math.log(Math.tan(Math.PI / 4 + p2 / 2) / Math.tan(Math.PI / 4 + p1 / 2));
  const Fc = Math.cos(p1) * Math.tan(Math.PI / 4 + p1 / 2) ** n / n;
  const rho = (lat: number) => Fc / Math.tan(Math.PI / 4 + lat / 2) ** n;
  const proj = (lon: number, lat: number) => { const r = rho(lat * rad), th = n * (lon * rad - lon0);
    return { px: 400 + 1800 * r * Math.sin(th), py: 300 - 1800 * (rho(lat0) - r * Math.cos(th)) }; };
  const pairs = [];
  for (const lon of [-5, 5, 15, 25, 35]) for (const lat of [36, 46, 56]) pairs.push({ ...proj(lon, lat), lon, lat });
  const fit = F.bestFit(pairs, [])!;
  assert.equal(fit.kind, "curved");
  const flat = F.fitAffine(pairs)!;
  const test = proj(20, 52); // a locality between the alignment points
  const [lonC, latC] = F.toLonLat(fit, test.px, test.py);
  const [lonF, latF] = F.toLonLat(flat, test.px, test.py);
  const eC = F.haversineKm(lonC, latC, 20, 52), eF = F.haversineKm(lonF, latF, 20, 52);
  assert.ok(eC < eF / 3 && eC < 15, `curved ${eC.toFixed(1)} km, flat ${eF.toFixed(1)} km`);
  assert.match(F.howText(fit, "Sketch map", 15), /curved fit for a projected map/);
  // a plain grid figure stays flat: the curved fit does not predict left-out points better
  const grid = [];
  for (const lon of [-14, -12, -10, -8]) for (const lat of [5, 7, 9]) grid.push({ px: (lon + 14) * 125, py: (11 - lat) * 800 / 7, lon, lat });
  assert.equal(F.bestFit(grid, [])!.kind, "affine");
  assert.equal(F.solveLinear([[0, 0], [0, 0]], [1, 1]), null);
});

test("localities read from labels go in a locality column, only when there are any", async () => {
  const F = await import("../src/frontend/figuremap.ts");
  const fit = F.fitGrid(0, 10, 100, 11, 0, 50, 100, 49)!;
  const plain = F.marksToTable([{ x: 10, y: 10, sp: 1 }], ["A b"], fit, 5, "Ref", "how");
  assert.ok(!plain.split("\n")[0].includes("locality"));
  const t = F.marksToTable([{ x: 10, y: 10, sp: 1, loc: "Salem\tCreek" }, { x: 20, y: 20, sp: 1 }], ["A b"], fit, 5, "Ref", "how").trim().split("\n");
  assert.equal(t[0].split("\t")[3], "locality");
  assert.equal(t[1].split("\t")[3], "Salem Creek");
  assert.equal(t[2].split("\t")[3], "");
  assert.match(t[1], /locality as labelled on the figure/);
});

test("a name taken from the taxonomy keeps the figure's wording in the notes (2026-12-13)", async () => {
  const F = await import("../src/frontend/figuremap.ts");
  const fit = F.fitGrid(0, 10, 100, 11, 0, 50, 100, 49)!;
  const t = F.marksToTable([{ x: 10, y: 10, sp: 1 }, { x: 20, y: 20, sp: 2 }], ["Aphyosemion ogoense", "Aphyosemion australe"], fit, 5, "Ref", "how",
    ["Roloffia ogoensis", "Aphyosemion australe"]).trim().split("\n");
  assert.match(t[1], /species written as Roloffia ogoensis on the figure/);
  assert.ok(!/written as/.test(t[2]), "unchanged names say nothing");
  assert.equal(t[1].split("\t")[0], "Aphyosemion ogoense");
});
