import { test } from "node:test";
import assert from "node:assert/strict";
import { findSites, sitesByBasin, sitesTable } from "../src/frontend/papersites.ts";
import { readTable, reviewRows, suggestMapping } from "../src/frontend/localities.ts";

const at = (t: string) => findSites(t).map((s) => [s.lat, s.lon].map((x) => Math.round(x * 1000) / 1000));

test("coordinates in the ways papers print them", () => {
  assert.deepEqual(at("near Villa Fátima 0°58'57\"N, 69°56'9\"W 168"), [[0.983, -69.936]]);
  assert.deepEqual(at("Congo, 12°34,5'S 25°10,2'E"), [[-12.575, 25.17]], "decimal commas");
  assert.deepEqual(at("S 25◦30′ W 53◦40′"), [[-25.5, -53.667]], "letters first, signs of a TeX paper");
  assert.deepEqual(at("70°2'20\"W, 1°12'8\"N"), [[1.202, -70.039]], "longitude first");
  assert.deepEqual(at("Lac Tele 1° 20’ north, 17° 9’ east"), [[1.333, 17.15]]);
  assert.deepEqual(at("Kindu 2.95°S, 25.92°E; Ndian 0.62N 9.35E"), [[-2.95, 25.92], [0.62, 9.35]]);
  assert.deepEqual(at("25°30'S 53°40'O"), [[-25.5, -53.667]], "oeste");
  assert.deepEqual(at("GPS coordinates: -1.2344, 36.8123"), [[-1.234, 36.812]]);
  assert.deepEqual(at("25°35'17\"S,\n53°29'56\"W"), [[-25.588, -53.499]], "over two lines");
});

test("what is no place is left out", () => {
  for (const t of ["95 °C for 30 s, 58 °C for 30 s", "Status 49.0412, 0.0629", "doi.org/10.1111/j.1755-0998.2009.02785", "between 4°31'N and 5°35'N", "the tropics (5°N, 72°W)", "25°75'S, 53°40'W", "95°10'N, 20°10'E", ""]) assert.deepEqual(at(t), [], t);
});

test("each place has its words, its number and its page; the parts of one row belong together", () => {
  const s = findSites("\fA page.\n\fTable 1\n1 Francisco Sá, MG 16°39'01.0\"S, 43°42'49.0\"W 578 m\nT3 a 25°27'36.18\"S, 53°31'51.69\"W 291 24 Andrada River, tributary of Iguaçu. b 25°29'29.70\"S, 53°31'55.08\"W 263 37\nc 25°31'2.28\"S, 53°32'34.44\"W 309\nThe dam (25°30'S, 53°40'W) and again 25°30'S, 53°40'W.");
  assert.deepEqual(s.map((x) => [x.page, x.code, x.name, x.metres, x.count]), [[2, "1", "Francisco Sá, MG", 10, 1], [2, "T3a", "Andrada River, tributary of Iguaçu", 10, 1],
    [2, "T3b", "Andrada River, tributary of Iguaçu", 10, 1], [2, "T3c", "Andrada River, tributary of Iguaçu", 10, 1], [2, "", "The dam", 1850, 2]]);
  assert.equal(s[0].text, "1 Francisco Sá, MG 16°39'01.0\"S, 43°42'49.0\"W 578 m");
});

test("the table is read by Your localities without questions", () => {
  const t = readTable(sitesTable(findSites("\fKindu\tbridge 2°57'S, 25°55'E\nLac Tele 1°20'N, 17°9'E"), "paper.pdf"));
  const rows = reviewRows(t, suggestMapping(t));
  assert.deepEqual(rows.map((r) => [r.id, r.locality, r.lat, r.lon, r.uncertainty, r.reference, r.status]), [["", "Kindu bridge", -2.95, 25.9166667, 1850, "paper.pdf", rows[0].status], ["", "Lac Tele", 1.3333333, 17.15, 1850, "paper.pdf", rows[1].status]]);
  assert.ok(rows.every((r) => r.status === "ok" || r.status === "warn"));
});

test("the basin with the most sites comes first", () => {
  const a = { id: "1", name: "A" }, b = { id: "2", name: "B" };
  assert.deepEqual(sitesByBasin([a, b, null, b]), [{ basin: b, sites: 2 }, { basin: a, sites: 1 }]);
});
