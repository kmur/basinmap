import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { drawnOn, drewHtml, figure, finding, speciesDrawn, whatIs } from "../src/frontend/drawings.ts";
import type { Drawing, Illustrator } from "../src/frontend/drawings.ts";

const one = (x: Partial<Drawing>): Drawing => ({ id: "a", fish: [{ lib: "Loricaria" }], no: "ARC_1", url: "https://example.org/1", img: "/a.jpg", w: 4, h: 3, ...x });
const cichla = { s: "Cichla temensis", k: "X1" };
const rows = [one({ fish: [cichla], as: "Sarabiana", date: "1865-08-23", place: "Porto de Moz" }), one({ id: "b", fish: [cichla, { s: "Heros efasciatus", lib: "Heros" }] }), one({ id: "c", date: "1865-09" })];
const holder = { name: "Someone", holder: "Library", rights: "Public domain", rightsUrl: "https://example.org/r" };

test("a date says no more than the catalogue", () => {
  assert.deepEqual(["1865-08-23", "1865-08", "1865", ""].map(drawnOn), ["23 August 1865", "August 1865", "1865", ""]);
});
test("drawings are found by old name, today's name, place and date", () => {
  assert.deepEqual(finding(rows, "temensis").map((d) => d.id), ["a", "b"]);
  assert.deepEqual(finding(rows, "sarabiana moz").map((d) => d.id), ["a"]);
  assert.deepEqual(finding(rows, "loricaria september").map((d) => d.id), ["c"]);
  assert.equal(finding(rows, "").length, 3);
});
test("a sheet counts for each species on it, and a genus for none", () => {
  assert.deepEqual(speciesDrawn(rows).map((x) => [x.s, x.n]), [["Cichla temensis", 2], ["Heros efasciatus", 1]]);
  assert.match(whatIs(rows[2]), /a fish of the genus <em>Loricaria/);
  assert.match(whatIs(one({ fish: [{ lib: "Loricariidae" }] })), /family Loricariidae/);
});
test("a figure names the holder, number and rights, and escapes labels", () => {
  const html = figure(one({ as: "<b>", words: "<i>" }), holder);
  assert.ok(!html.includes("<b>") && !html.includes("<i>"));
  for (const s of ["Library, ARC_1", "Public domain", "https://example.org/r"]) assert.ok(html.includes(s), s);
});
test("the species report shows a few sheets and says how many there are", () => {
  const html = drewHtml([{ id: "x", name: "Someone", holder: "Library", rights: "Public domain", rightsUrl: "https://example.org/r", n: 5, name_of: "Cichla temensis", sheets: rows.slice(0, 2) }]);
  assert.match(html, /2 of 5 drawings by <a href="\/illustrators\?who=x&amp;q=Cichla%20temensis">Someone/);
  assert.equal(drewHtml(undefined), "");
});
test("the published drawings: each sheet once, with a picture, a source and the journey's own stops", () => {
  const read = (f: string) => JSON.parse(readFileSync(new URL(`../src/frontend/data/${f}.json`, import.meta.url), "utf8"));
  const p: Illustrator = read("illustrator-burkhardt"), stops = new Set(read("expedition-thayer").stops.map((s: any) => s.n));
  assert.equal(new Set(p.drawings.map((d) => d.id)).size, p.drawings.length);
  for (const d of p.drawings) {
    assert.ok(d.fish.length && d.fish.every((f) => f.s || f.lib), d.no);
    assert.match(d.url, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    assert.ok(!d.date || /^186[56]/.test(d.date), d.no);
    assert.ok((d.stops || []).every((n) => stops.has(n)), d.no);
    assert.ok(readFileSync(new URL(`../src/frontend${d.img}`, import.meta.url)).length > 1000, d.img);
  }
});
