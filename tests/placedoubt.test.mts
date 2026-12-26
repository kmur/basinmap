import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { apartHtml, doubtfulInBasin, doubtfulInPlace, introducedShare, regionsHere, regionsOfCountry, setApart } from "../src/frontend/placedoubt.ts";
import { SAME_FISH } from "../src/frontend/samefish.ts";
import { OLD_NAMES } from "../src/frontend/oldnames.ts";
import { rankHits } from "../src/frontend/crosssearch.ts";
import { checklistCsv, outletMisleads } from "../src/frontend/report.ts";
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
  assert.match(apartHtml([{ name: "Lepisosteus osseus", count: 2, why: "why" }], false, esc), /1 species known only from uncertain records left out[\s\S]*Include them/);
  assert.equal(apartHtml([], false, esc), "");
});

test("a fish of the sea is set apart from a river's list, and so is an old name", () => {
  const sea = { species: { ...lite.species, S: ["Pacific sardine", "", "", 1] } };
  const rows = [{ scientificName: "Sardinops sagax", taxonKey: "S", count: 5 }, { scientificName: "Catostomus occidentalis", taxonKey: "C", count: 900 },
    { scientificName: "Amblodon lineatus", taxonKey: Object.keys(OLD_NAMES).find((k) => OLD_NAMES[k] === "Amblodon lineatus")!, count: 2 }];
  const out = doubtfulInBasin(rows, "7030014930", "771", { US: 9 }, "x", sea);
  assert.equal(out.size, 2);
  assert.match(out.get("S")!, /sea/);
  assert.match([...out.values()][1], /old name/i);
  assert.match(apartHtml([{ name: "Sardinops sagax", count: 5, why: "w" }], false, esc, true), /1 species set apart as uncertain records or as fishes of the sea, left out/);
});

test("the flow at one small river mouth is not given for a whole coast", () => {
  assert.equal(outletMisleads(0.07, 300, 20000), true);
  assert.equal(outletMisleads(190, 300, 20000), false);
  assert.equal(outletMisleads(0.01, 1, 9000), false, "a desert");
  assert.equal(outletMisleads(0.07, null, 20000), false);
});

test("a CSV says what was left out, or which rows are doubtful", () => {
  const sp = [{ name: "Psephurus gladius", key: "P", count: 1 }];
  assert.match(checklistCsv([], { left: 1 }), /# 1 species left out as uncertain records or as fishes of the sea/);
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

test("single-island and single-river fishes elsewhere are doubtful however many jars say so", () => {
  const row = (scientificName: string, count: number) => ({ scientificName, taxonKey: scientificName, count });
  const out = doubtfulInBasin([row("Sicyopterus stimpsoni", 21), row("Meda fulgida", 5), row("Vorhisia vulpes", 1), row("Ictiobus bubalus", 400)], "7030047060", "742", { US: 9 }, "x", lite);
  assert.deepEqual([...out.keys()], ["Sicyopterus stimpsoni", "Meda fulgida", "Vorhisia vulpes"]);
  assert.equal(doubtfulInBasin([row("Meda fulgida", 600)], "7060000000", "772510", { US: 9 }, "x", lite).size, 0, "at home in the Gila");
});

test("a stray in a country of two parts: judged by the part its records are in", () => {
  const two = { species: { A: ["Arapaima", "PE", "4 7!"] } };
  const doc = { species: { A: [["7080000010", 1990, 2, 0]] }, basin_info: { "7080000010": ["x", "US"] } };
  assert.equal(doubtfulInPlace([{ key: "A", count: 2 }], "US", two).size, 0);
  assert.equal(doubtfulInPlace([{ key: "A", count: 2 }], "US", two, undefined, regionsHere(doc, "US")).size, 1);
});

test("a fish listed twice, or under a jar's old name, counts once", () => {
  const rows = (...keys: string[]) => keys.map((key) => ({ key, count: 140 }));
  const doubt = doubtfulInPlace(rows("LDP7B", "3BL2Z"), "US", { species: {} }); // Allohistium and Etheostoma cinereum
  assert.deepEqual([...doubt.keys()], ["LDP7B"]);
  assert.match(doubt.get("LDP7B")!, /Another name of Etheostoma cinereum/);
  assert.equal(doubtfulInPlace(rows("LDP7B"), "US", { species: {} }).size, 0, "alone it stays: the fish is there");
  assert.deepEqual([...doubtfulInPlace(rows("M4PQY"), "US", { species: {} }).keys()], ["M4PQY"]); // Acipenser agassizii
  for (const [key, [from, to, kept]] of Object.entries(SAME_FISH)) assert.ok(key !== to && from !== kept && !SAME_FISH[to], from);
});

test("fossils are no fishes of a country", () => {
  const doubt = doubtfulInPlace([{ key: "M4PWJ", name: "Acipenser albertensis", count: 1 }, { key: "X", name: "Acipenser fulvescens", count: 1 }], "US", { species: {} });
  assert.deepEqual([...doubt.keys()], ["M4PWJ"]);
});

test("a hybrid is set apart from the species (2026-12-25)", () => {
  const out = doubtfulInPlace([{ key: "1", name: "Salmo trutta × Salvelinus fontinalis", count: 900 }, { key: "2", name: "Salmo trutta", count: 5 }], "DE", null);
  assert.match(String(out.get("1")), /hybrid/i);
  assert.ok(!out.has("2"));
});
