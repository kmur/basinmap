import { test } from "node:test";
import assert from "node:assert/strict";
import { axisPos, basinCount, profileCompare as compareText, fmt, percentileOf, profileBarHtml, profileCsv, profileMonths, profileRows } from "../src/frontend/profile.ts";

const esc = (s: any) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const doc = { species: { A: { n: 12, v: { air_temp_c: [100, 120, 150, 200, 250, 280, 300, 210], lake_pc: [0, 0, 0, 0, 0, 0, 0, 0], bad: [1] },
  m: { t: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] } } } };
const defs = [{ key: "air_temp_c", label: "Air temperature", unit: "°C" }, { key: "lake_pc", label: "Lakes", unit: "%" }, { key: "bad", label: "x", unit: "" }];
const conv = (k: string, raw: any) => (k === "air_temp_c" ? raw / 10 : raw);

test("rows are converted and junk skipped", () => {
  const rows = profileRows(doc, "A", defs, conv);
  assert.deepEqual(rows.map((r) => r.key), ["air_temp_c", "lake_pc"]);
  assert.deepEqual(rows[0].q, [10, 12, 15, 20, 25, 28, 30]);
  assert.equal(rows[0].weighted, 21);
  assert.equal(basinCount(doc, "A"), 12);
  assert.equal(profileMonths(doc, "A").t.length, 12);
  assert.deepEqual(profileRows(doc, "missing", defs, conv), []);
});

test("percentiles and comparison words", () => {
  const r = profileRows(doc, "A", defs, conv)[0];
  assert.equal(percentileOf(r.q, 20), 0.5);
  assert.equal(percentileOf(r.q, 29), 0.95);
  assert.equal(percentileOf(r.q, 5), 0);
  const w = { more: "warmer", less: "colder" };
  assert.equal(compareText(r, 29, w), "warmer than 95% of its basins");
  assert.equal(compareText(r, 11, w), "colder than 95% of its basins");
  assert.equal(compareText(r, 35, w), "warmer than any basin where it has been recorded");
  assert.equal(compareText(r, 20, w), "");
  assert.equal(axisPos(r, 20), 50);
  const flat = profileRows(doc, "A", defs, conv)[1];
  assert.equal(axisPos(flat, 0), 50);
});

test("bar html and csv", () => {
  const r = profileRows(doc, "A", defs, conv)[0];
  const html = profileBarHtml(r, esc, 29);
  assert.match(html, /median 20°C/);
  assert.match(html, /class="prof-mark" style="left:95%"/);
  assert.doesNotMatch(profileBarHtml(r, esc, null), /prof-mark/);
  assert.equal(fmt(1234.5), "1,235");
  assert.equal(fmt(12.34), "12.3");
  const csv = profileCsv(profileRows(doc, "A", defs, conv), "Gambusia, x", 12);
  assert.equal(csv.split("\n")[1], '"Gambusia, x",Air temperature,°C,12,10,12,15,20,25,28,30,21');
});
