// The small maps' sums (src/frontend/minimap.ts), and the outlines in the repository.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { decodeShape, frameOf, mainRings, miniHtml, pathOf, tilesOf, viewOf, westOf, type Ring } from "../src/frontend/minimap.ts";

const box = (w: number, s: number, e: number, n: number): Ring => [[w, s], [e, s], [e, n], [w, n]];
const lines = (name: string) => new Map(readFileSync(new URL(`../src/frontend/data/${name}`, import.meta.url), "utf8").trim().split("\n").map((l) => l.split("\t") as [string, string]));
const places = lines("country-shapes.txt"), basins = lines("basin-shapes.txt");
const bounds = (rings: Ring[]) => { const p = rings.flat(); const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };

test("an encoded ring comes back in degrees", () => {
  assert.deepEqual(decodeShape("100000 _p~iF~ps|U_ulLnnqC_mqNvxq`@"), [[[-120.2, 38.5], [-120.95, 40.7], [-126.453, 43.252]]]);
  assert.deepEqual(decodeShape(""), []);
});

test("outlines lie where the places are", () => {
  const near = (a: number[], b: number[]) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 0.6, `${a} is not ${b}`));
  near(bounds(decodeShape(places.get("US-CA")!)), [-124.4, 32.5, -114.1, 42]);
  near(bounds(decodeShape(places.get("CD")!)), [12.2, -13.5, 31.3, 5.4]);
  assert.ok(bounds(decodeShape(places.get("FR")!))[1] > 40, "French Guiana and Réunion have outlines of their own");
  assert.ok(places.has("GF") && places.has("RE"));
  const j = [...basins].find(([k]) => k.endsWith(" 7060043860"))!; // the St. Johns
  const b = bounds(decodeShape(j[1]));
  assert.ok(b[0] > -83 && b[2] < -80 && b[1] > 27 && b[3] < 31.5, String(b));
});

test("every shape can be drawn", () => {
  for (const [k, s] of [...places, ...basins]) assert.ok(decodeShape(s).length, k);
});

test("the frame holds the shape, and tiles cover the frame", () => {
  for (const r of [box(-82, 28, -81, 30), box(10, -10, 30, 5), box(179, -18, 179.5, -17)]) {
    const f = frameOf([r], westOf([r]), 9), p = pathOf([r], f).match(/-?[\d.]+/g)!.map(Number);
    p.forEach((v, i) => assert.ok(v >= 0 && v <= (i % 2 ? f.h : f.w)));
    const t = tilesOf(f);
    assert.ok(t.length <= 6 && t.every((x) => x.x >= 0 && x.x < 2 ** f.z && x.y >= 0 && x.y < 2 ** f.z));
    assert.ok(Math.min(...t.map((x) => x.left)) <= 0 && Math.max(...t.map((x) => x.left + 256)) >= f.w);
  }
});

test("a country over the date line stays in one piece, far specks do not widen the frame", () => {
  const fiji = [box(177, -19, 180, -16), box(-180, -17, -179, -16)];
  assert.equal(westOf(fiji), 177);
  assert.ok(frameOf(fiji, 177, 9).z >= 5);
  const chile = [box(-75, -55, -67, -18), box(-109.4, -27.2, -109.2, -27.1)];
  assert.equal(mainRings(chile).length, 1);
  assert.match(viewOf([fiji], 900, 700), /^(17\d|-1[78]\d)\.\d\d,-17\.\d\d,\d$/);
});

test("a ring just west of the frame's own cut is not torn across the picture", () => {
  const main = [box(30, 0, 130, 50)], f = frameOf(main, westOf(main), 9);
  const xs = pathOf([box(29, 10, 31, 12)], f).match(/-?[\d.]+/g)!.map(Number).filter((_, i) => i % 2 === 0);
  assert.ok(Math.max(...xs) - Math.min(...xs) < 10);
});

test("the picture is a link with words, and none without a shape", () => {
  const html = miniHtml({ shapes: [[box(-82, 28, -81, 30)]], href: "/?river=1&x=2", label: "Where \"it\" lies" });
  assert.match(html, /href="\/\?river=1&amp;x=2" aria-label="Where &quot;it&quot; lies"/);
  assert.match(html, /OpenStreetMap/);
  assert.equal(miniHtml({ shapes: [], href: "/", label: "" }), "");
  assert.match(miniHtml({ shapes: [[box(166.9, -0.55, 166.91, -0.54)]], href: "/", label: "" }), /mini-ring/);
});
