// 2026-12-13: USGS HUC-8 cross-reference (src/frontend/huc8.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { hucCell, hucEntries, hucLineHtml, hucText, mayBeUS } from "../src/frontend/huc8.ts";

const units = { units: { "03150105": ["Upper Coosa", "AL,GA", [-86, 33, -84, 35], 5000], "03150104": ["Etowah", "GA", [-85, 33, -84, 34], 4800], "03150106": ["Middle Coosa", "AL", [0, 0, 0, 0], 1] } };
const cw = { basins: { "7060001": [["03150104", 30], ["03150105", 62], ["03150106", 6], ["03150107", 2]], "7060002": [["03150105", 98]], bad: "x" } };
const esc = (s: any) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

test("entries, largest share first; unknown codes kept without a name; none elsewhere", () => {
  const e = hucEntries(cw, units, "7060001");
  assert.deepEqual(e.map((x) => x.code), ["03150105", "03150104", "03150106", "03150107"]);
  assert.equal(e[0].name, "Upper Coosa");
  assert.equal(e[3].name, "");
  assert.deepEqual(hucEntries(cw, units, "1234"), []);
  assert.deepEqual(hucEntries(null, units, "7060001"), []);
});

test("text: shares, +n beyond three, no share when one HUC-8 covers the basin", () => {
  assert.equal(hucText(hucEntries(cw, units, "7060001")), "Upper Coosa (03150105, 62%), Etowah (03150104, 30%), Middle Coosa (03150106, 6%) +1");
  assert.equal(hucText(hucEntries(cw, units, "7060002")), "Upper Coosa (03150105)");
  assert.equal(hucText([]), "");
  assert.equal(hucCell(hucEntries(cw, units, "7060001")), "03150105 Upper Coosa +3");
});

test("card line: states, escaped, nothing outside the US", () => {
  const html = hucLineHtml(hucEntries(cw, units, "7060001"), esc);
  assert.match(html, /^<span class="huc8-line" title="03150105 Upper Coosa \(AL, GA\): about 62% of this basin;/);
  assert.match(html, /USGS HUC-8: Upper Coosa/);
  assert.match(html, /· AL, GA<\/span>/);
  assert.equal(hucLineHtml([], esc), "");
});

test("mayBeUS: US, Alaska, Aleutians past 180°, Puerto Rico; not Europe, Africa or Brazil", () => {
  assert.ok(mayBeUS([-86, 33, -84, 35]));
  assert.ok(mayBeUS([-150, 60, -149, 61]));
  assert.ok(mayBeUS([174, 51, 176, 53]));
  assert.ok(mayBeUS([-67, 18, -66, 18.5]));
  assert.ok(!mayBeUS([5, 45, 6, 46]));
  assert.ok(!mayBeUS([10, -1, 11, 0]));
  assert.ok(!mayBeUS([-50, -10, -45, -5]));
  assert.ok(!mayBeUS(null));
});

test("search by code start or name words; basins of a HUC-8; NAS state pages (2026-12-13)", async () => {
  const H = await import("../src/frontend/huc8.ts");
  const u = { units: { "03150105": ["Upper Coosa", "AL,GA", [-86, 33, -84, 35], 1], "03150104": ["Etowah", "GA", [0, 0, 1, 1], 1], "18070203": ["Santa Ana", "CA", [0, 0, 1, 1], 1], "17090012": ["Lower Willamette", "OR,WA", [0, 0, 1, 1], 1], "04150500": ["Lake Ontario", "NY,CN", [0, 0, 1, 1], 1] } };
  assert.deepEqual(H.searchUnits(u, "03150105").map((h: any) => h.code), ["03150105"]);
  assert.deepEqual(H.searchUnits(u, "0315").map((h: any) => h.code), ["03150104", "03150105"]);
  assert.deepEqual(H.searchUnits(u, "upper coo").map((h: any) => h.name), ["Upper Coosa"]);
  assert.deepEqual(H.searchUnits(u, "willam").map((h: any) => h.code), ["17090012"]);
  assert.deepEqual(H.searchUnits(u, "x"), [], "one letter is too short");
  assert.equal(H.searchUnits(u, "santa ana")[0].bbox.length, 4);
  const cw = { basins: { a: [["03150105", 62], ["03150104", 30]], b: [["03150105", 98]], c: [["18070203", 100]] } };
  assert.deepEqual(H.basinsInUnit(cw, "03150105"), [["b", 98], ["a", 62]]);
  assert.deepEqual(H.nasLinks("NY,CN").map((n: any) => n.url), ["https://nas.er.usgs.gov/queries/huc8.aspx?state=NY"]);
  assert.match(H.hucLineHtml(H.hucEntries(cw, u, "a"), (x: any) => String(x)), /USGS NAS introduced species: <a href="https:\/\/nas\.er\.usgs\.gov\/queries\/huc8\.aspx\?state=AL"/);
});
