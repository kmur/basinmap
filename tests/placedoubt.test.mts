import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { apartHtml, doubtfulInBasin, doubtfulInPlace, introducedShare, regionsOfCountry, setApart } from "../src/frontend/placedoubt.ts";
import { rankHits } from "../src/frontend/crosssearch.ts";
import { checklistCsv } from "../src/frontend/report.ts";
import { breakdownHtml } from "../src/frontend/breakdown.ts";

const esc = (s: any) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const lite = { species: { P: ["Chinese paddlefish", "", "6"], G: ["Longnose gar", "", "4 6"], T: ["Nile tilapia", "BR!", "6!"], M: ["Many", "", "6"], A: ["Arapaima"] } };

test("a stray is set apart in a country, a listed or much recorded one is not", () => {
  const sp = [{ key: "P", count: 1 }, { key: "G", count: 2 }, { key: "T", count: 40 }, { key: "M", count: 100 }, { key: "A", count: 3385 }];
  assert.deepEqual([...doubtfulInPlace(sp, "BR", lite).keys()], ["P", "G"]);
  assert.deepEqual([...doubtfulInPlace(sp, "CN", lite).keys()], [], "China reaches parts 3 and 4: the gar is a stray only in 4");
  assert.deepEqual([...doubtfulInPlace(sp, "TH", lite).keys()], ["G"]);
  assert.equal(doubtfulInPlace(sp, "XX", lite).size, 0, "a country we cannot place");
  assert.equal(doubtfulInPlace(sp, "BR", null).size, 0);
  assert.equal(regionsOfCountry("BEN-1"), "", "a state code is not a country");
});

test("a record that says introduced is a statement, not a mistake", () => {
  const doc = { species: { G: [["6060000010", 2011, 2, 2], ["7060000010", 1900, 50, 0]] }, basin_info: { "6060000010": ["x", "BR"], "7060000010": ["y", "US"] } };
  assert.equal(introducedShare(doc, "BR")("G"), 1);
  assert.equal(doubtfulInPlace([{ key: "G", count: 2 }], "BR", lite, introducedShare(doc, "BR")).size, 0);
});

test("the paddlefish in the real file", () => {
  const real = JSON.parse(readFileSync(new URL("../src/frontend/data/species-lite.json", import.meta.url), "utf8"));
  assert.ok(doubtfulInPlace([{ key: "4NGTQ", count: 1 }], "BR", real).has("4NGTQ"));
});

test("a basin follows the river page's rules", () => {
  const rows = [{ scientificName: "Lepisosteus osseus", taxonKey: "G", count: 2, maps: [{ id: "ancient-fishes" }] }, { scientificName: "Arapaima gigas", taxonKey: "A", count: 9 }];
  assert.deepEqual([...doubtfulInBasin(rows, "6060453440", "624", { BR: 9 }, "ancient-fishes", lite).keys()], ["G"]);
  const s = setApart(rows, (x) => x.taxonKey, new Map([["G", "why"]]));
  assert.deepEqual([s.kept.length, s.apart.length], [1, 1]);
  assert.match(apartHtml([{ name: "Lepisosteus osseus", count: 2, why: "why" }], false, esc), /1 doubtful species left out[\s\S]*Include them/);
  assert.equal(apartHtml([], false, esc), "");
});

test("a CSV says what was left out, or which rows are doubtful", () => {
  const sp = [{ name: "Psephurus gladius", key: "P", count: 1 }];
  assert.match(checklistCsv([], { left: 1 }), /# 1 doubtful species left out/);
  const csv = checklistCsv(sp, { doubt: new Map([["P", "why"]]) });
  assert.match(csv, /,doubtful\n/);
  assert.match(csv, /,yes\n$/);
  assert.doesNotMatch(checklistCsv(sp, {}), /doubtful/);
});

test("the bars say which maps they count", () => {
  assert.match(breakdownHtml([{ iucn: "LC", origin: "" }] as any, esc, "All maps together: 313 species"), /All maps together: 313 species/);
});

test("the genus typed comes before names that only contain it", () => {
  const hits = [{ label: "Melanorivulus salmonicaudus", kind: "species" }, { label: "dawson river salmon", kind: "common" }, { label: "Salmostoma", kind: "genus" },
    { label: "Salmo", kind: "genus" }, { label: "Salmo trutta", kind: "species" }];
  assert.deepEqual(rankHits(hits, "salmo").map((h) => h.label), ["Salmo", "Salmo trutta", "Salmostoma", "Melanorivulus salmonicaudus", "dawson river salmon"]);
  assert.deepEqual(rankHits([{ label: "Trout perch", kind: "species" }, { label: "Brown trout", kind: "common" }], "zzz").map((h) => h.label), ["Trout perch", "Brown trout"], "no match keeps the order");
});

test("the basin classes file is whole", () => {
  const doc = JSON.parse(readFileSync(new URL("../src/frontend/data/basin-classes.json", import.meta.url), "utf8"));
  assert.equal(doc.schema, "basinmap-basin-classes/1");
  assert.ok(Object.keys(doc.basins).length > 10000);
  assert.ok(Object.entries(doc.basins).every(([id, row]: any) => /^\d{10}$/.test(id) && row.length === 2));
});
