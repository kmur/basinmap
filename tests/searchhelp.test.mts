import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bearsRiver, fishWord, nothingFound, offMap, rankHitsOf, reachesNamed, riverAtTown, riverOf, SPLIT_FAMILIES } from "../src/frontend/searchhelp.ts";
import { addWorldNames, parseBasinNames } from "../src/frontend/basinnames.ts";
import { SCOPE_TEXT } from "../src/frontend/specieslink.ts";
import { FAMILY_GENERA, familyOfGenus } from "../src/frontend/genusfamilies.ts";

const read = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const names = parseBasinNames(read("src/frontend/data/basin-names.json"));
addWorldNames(names, read("src/frontend/data/basin-names-world.json"));
const orders = read("src/frontend/data/family-orders.json").families;
const cc = (c: string) => c;

test("the river a label names", () => {
  assert.equal(riverOf("Xingu, 62 km south-east of Altamira"), "xingu");
  assert.equal(riverOf("Upper Suwannee"), "suwannee");
  assert.equal(riverOf("Rio Negro at Manaus"), "rio negro");
  assert.ok(bearsRiver({ label: "Withlacoochee", detail: "Suwannee · FL, GA" }, "suwannee"));
  assert.ok(!bearsRiver({ label: "Withlacoochee", detail: "" }, ""));
});

test("a river of the very name stands first; what fishes are called does not", () => {
  const fishes = ["Suwannee bass", "Lake sturgeon", "Common trout"];
  assert.ok(fishWord("sturgeon", fishes));
  assert.ok(!fishWord("suwannee", fishes));
  for (const q of ["Xingu", "Sesan", "Mekong"]) {
    const hits = reachesNamed(names, q, cc, fishes);
    assert.ok(hits.length && hits[0].best === 1, q);
  }
  assert.deepEqual(reachesNamed(names, "sturgeon", cc, fishes), []);
  assert.deepEqual(reachesNamed(null, "Xingu", cc, fishes), []);
});

test("a river at a town", () => {
  const hits = riverAtTown(names, "Mekong at Pakse", cc);
  assert.ok(hits.length);
  assert.match(hits[0].label, /Mekong.*Pakse/i);
  assert.deepEqual(riverAtTown(names, "cichlids in Mexico", cc), []);
  assert.deepEqual(riverAtTown(names, "Nowhere at Pakse", cc), []);
});

test("orders, and families our names do not keep apart", () => {
  const groups = [
    { id: "cichlidae", title: "Cichlids (Cichlidae)", entries: [{ kind: "family", label: "Cichlidae", speciesKeys: [1, 2] }] },
    { id: "cyprinidae", title: "Carps", entries: [{ kind: "family", label: "Cyprinidae", speciesKeys: [1] }] }];
  const c = rankHitsOf("Cichliformes", orders, groups);
  assert.equal(c.length, 1);
  assert.equal(c[0].label, "Cichliformes: Cichlids");
  assert.equal(c[0].best, 0);
  const d = rankHitsOf("danionidae", orders, groups);
  assert.match(d[0].detail, /Cyprinidae/);
  assert.deepEqual(rankHitsOf("bass", orders, groups), []);
  for (const [k, [family]] of Object.entries(SPLIT_FAMILIES)) assert.ok(k.endsWith("idae") && orders[family], k);
});

test("a fish without a map, and nothing at all", () => {
  const doc = { species: { A: ["Gadus morhua", 0, 0] }, names: { "gadus callarias": "A" } };
  assert.equal(offMap("Gadus morhua", doc), "Gadus morhua");
  assert.equal(offMap("gadus callarias", doc), "Gadus morhua");
  assert.equal(offMap("Gadus", doc), "Gadus");
  assert.equal(offMap("gad", null), null);
  assert.equal(offMap("Hecht 12", doc), null);
  assert.ok(nothingFound("Hecht").includes(SCOPE_TEXT));
  assert.match(nothingFound("Gadus", "Gadus"), /^Gadus is known to science/);
});

test("families of genera: each genus once, each family with an order", () => {
  const all = Object.values(FAMILY_GENERA).flatMap((g) => g.split(" "));
  assert.equal(new Set(all).size, all.length);
  for (const f of Object.keys(FAMILY_GENERA)) assert.ok(orders[f], f);
  assert.equal(familyOfGenus("Cottus"), "Cottidae");
  assert.equal(familyOfGenus("Nope"), "");
});
