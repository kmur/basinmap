import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { addTraits, fitsTraits, traitsHtml, traitsOf, traitsText, waterHtml, waterOf, waterText } from "../src/frontend/traits.ts";
import { filterLife } from "../src/frontend/lifeview.ts";

const esc = (s: any) => String(s);
const doc = { species: { A: [60, "a", "b", "u"], B: [8, "p"], C: [0, "", "o"], D: [250] } };
const pool = () => { const p: any[] = ["A", "B", "C", "D", "E"].map((key) => ({ key })); addTraits(p, doc); return p; };

test("short rows leave the rest unknown", () => {
  assert.deepEqual(traitsOf(doc, "B"), { size: 8, food: "p", place: "", journey: "", guild: "" });
  assert.equal(traitsOf(doc, "E"), null);
  assert.equal(traitsOf(null, "A"), null);
});

test("every choice has to fit; what is not known never does", () => {
  const p = pool();
  const left = (c: any) => p.filter((s) => fitsTraits(s.traits, c)).map((s) => s.key).join("");
  assert.equal(left({}), "ABCDE");
  assert.equal(left({ size: "" }), "ABCDE");
  assert.equal(left({ size: "l" }), "A");
  assert.equal(left({ size: "s" }), "B", "size 0 is unknown, not small");
  assert.equal(left({ size: "l", food: "p" }), "");
  assert.equal(left({ journey: "s" }), "A", "no journey known is not a journey");
});

test("the choices count what they would leave, and say what is missing", () => {
  const html = traitsHtml(pool(), { size: "l" }, false, esc);
  assert.match(html, /<details class="life-traits" open>/);
  assert.match(html, /<option value="a">Mostly animals \(1\)/);
  assert.doesNotMatch(html, /Mostly plants and debris/, "the one plant eater is small");
  assert.match(html, /size, 2 of 5 species/);
  assert.match(html, /CC BY-NC/);
  assert.equal(traitsHtml([{ key: "E", traits: null }], {}, false, esc), "", "a map of crayfishes has none");
});

test("in the species list they work beside the other filters", () => {
  const s = pool().map((x) => ({ ...x, name: x.key, common: "", family: "", joined: [], group: "g", standing: "wild" }));
  assert.deepEqual(filterLife(s as any, { group: "g", standing: "", query: "", traits: { size: "x" } }).map((x) => x.key), ["D"]);
});

test("one plain sentence", () => {
  assert.equal(traitsText(traitsOf(doc, "A")), "Grows to 60 cm (24 in), eats mostly animals, lives on the bottom and comes up from the sea to spawn.");
  assert.equal(traitsText(traitsOf(doc, "D")), "Grows to 2.5 m (8.2 ft).");
  assert.equal(traitsText(traitsOf(doc, "D"), "Potamotrygonidae"), "Is up to 2.5 m (8.2 ft) wide.");
  assert.equal(traitsText(null), "");
});

test("the file the site serves", () => {
  const d = JSON.parse(fs.readFileSync(new URL("../src/frontend/data/fish-traits.json", import.meta.url), "utf8"));
  const rows: any[] = Object.values(d.species);
  assert.ok(rows.length > 15000);
  assert.ok(rows.every((r) => r[0] >= 0 && r[0] < 1000 && ["", "p", "m", "a", undefined].includes(r[1]) && ["", "b", "n", "o", undefined].includes(r[2])));
});

test("the water FishBase reports: only what it gives, in both scales", () => {
  const doc = { species: { B: [24, 30, 6, 8, 5, 19], T: [18, 24], P: [null, null, 6.5, null] } };
  assert.equal(waterText(waterOf(doc, "B")), "FishBase reported range: water 24–30 °C (75–86 °F), pH 6–8, hardness 5–19 °dH.");
  assert.equal(waterText(waterOf(doc, "T")), "FishBase reported range: water 18–24 °C (64–75 °F).");
  assert.equal(waterText(waterOf(doc, "P")), "FishBase reported range: pH from 6.5.");
  assert.equal(waterOf(doc, "X"), null);
  assert.equal(waterHtml(null, String), "");
  assert.match(waterHtml(waterOf(doc, "T"), String), /FishBase reported range[\s\S]*CC BY-NC 4\.0/);
  const real = JSON.parse(fs.readFileSync(new URL("../src/frontend/data/fish-water.json", import.meta.url), "utf8"));
  assert.ok(Object.keys(real.species).length > 3000);
  for (const v of Object.values(real.species) as any[]) for (const i of [0, 2, 4]) if (v[i] != null && v[i + 1] != null) assert.ok(v[i] <= v[i + 1]);
});
