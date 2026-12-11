import { test } from "node:test";
import assert from "node:assert/strict";
import { locWords, matchPlaces, pickShards, shardUrl, shardsForWord, suggestPlaces } from "../src/frontend/locsearch.ts";

test("words as the build indexes them", () => {
  assert.deepEqual(locWords("Cap Estérias, GHP 98/5 (près de Libreville)"), ["cap", "esterias", "ghp", "98", "5", "pres", "libreville"]);
  assert.deepEqual(locWords("Rio de la Plata, 3 km N of the bridge"), ["rio", "plata", "3", "bridge"]);
  assert.deepEqual(locWords("Straße am Fluß"), ["strasse", "fluss"]);
});

const SPEC = { template: "/releases/v1/localities/{prefix}.json", prefixes: ["ca", "es", "rio", "riv", "ri", "98", "gh"], sizes: { ca: 900, es: 100, rio: 5000, riv: 300, ri: 40, "98": 10, gh: 20 } };

test("shard choice: longest key, smallest word", () => {
  assert.deepEqual(shardsForWord("riozinho", SPEC.prefixes), ["rio"]);
  assert.deepEqual(shardsForWord("ri", SPEC.prefixes), ["ri"]);
  assert.deepEqual(shardsForWord("es", ["esa", "est"]), ["esa", "est"]);
  assert.deepEqual(shardsForWord("zz", SPEC.prefixes), []);
  assert.deepEqual(pickShards(["cap", "esterias"], SPEC), ["es"]);
  assert.deepEqual(pickShards(["cap", "zzz"], SPEC), []);
  assert.equal(shardUrl(SPEC, "es"), "/releases/v1/localities/es.json");
});

const SHARD = { places: [
  ["Cap Esterias", 9.35, 0.62, 12, [1, 2], "GA", 11, "b1"],
  ["Cap Esterias, plage", 9.36, 0.63, 3, [3], "GA", 12, "b1"],
  ["Pointe Esterias", 9.4, 0.6, 1, [1], "GA", 13, "b1"],
  ["Estuary of the Como", 9.6, 0.4, 5, [9], "GA", 14, "b2"],
] };

test("every query word must start a word of the place", () => {
  assert.deepEqual(matchPlaces([SHARD, SHARD], "cap ester").map((p) => [p.text, p.records]), [["Cap Esterias", 12], ["Cap Esterias, plage", 3]]);
  assert.deepEqual(matchPlaces([SHARD], "esterias").map((p) => p.text), ["Cap Esterias", "Cap Esterias, plage", "Pointe Esterias"]);
  assert.deepEqual(matchPlaces([SHARD], "de la"), []);
  const p = matchPlaces([SHARD], "pointe")[0];
  assert.deepEqual([p.lon, p.lat, p.species, p.country, p.gbifID, p.basin], [9.4, 0.6, [1], "GA", 13, "b1"]);
});

test("suggestions for a locality without coordinates", () => {
  // Same species first among full matches; with 3+ words one may be missing.
  const s = suggestPlaces([SHARD], "Cap Esterias", 3, null);
  assert.deepEqual(s.map((x: any) => [x.place.text, x.sameSpecies]), [["Cap Esterias, plage", true], ["Cap Esterias", false]]);
  const g = suggestPlaces([SHARD], "Esterias", 99, new Set(["1"]));
  assert.deepEqual(g.map((x: any) => [x.place.text, x.sameGenus]), [["Cap Esterias", true], ["Pointe Esterias", true], ["Cap Esterias, plage", false]]);
  const loose = suggestPlaces([SHARD], "Cap Esterias Gabon", null, null);
  assert.deepEqual(loose.map((x: any) => [x.place.text, x.all]), [["Cap Esterias", false], ["Cap Esterias, plage", false]]);
  assert.deepEqual(suggestPlaces([SHARD], "the of", 1, null), []);
});
