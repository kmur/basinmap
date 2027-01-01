import { test } from "node:test";
import assert from "node:assert/strict";
import { bagIndex } from "../src/frontend/bagname.ts";
import { buildTaxonEntries, commonNames, normalizeAlias, searchTaxa } from "../src/frontend/explore.ts";
import { speciesItems } from "../src/frontend/globalsearch.ts";
import { TRADE_NAMES } from "../src/frontend/tradenames.ts";
import { PER_MAP, otherHits, rankHits } from "../src/frontend/crosssearch.ts";
import { speciesInMaps } from "../src/frontend/mappicker.ts";

const row = (key: string, name: string, n: number, vernacular: string[] = []) => ({ key, name, genus: name.split(" ")[0], family: "F", occurrence_count: n, vernacular });
const entries = (rows: any[], aliases: any = {}) => buildTaxonEntries({ species: rows }, { aliases });

test("the table: a few hundred names, each once, of species or genera", () => {
  assert.ok(TRADE_NAMES.length >= 300 && TRADE_NAMES.length <= 600);
  assert.equal(new Set(TRADE_NAMES.map(([n]) => normalizeAlias(n))).size, TRADE_NAMES.length);
  for (const [name, targets] of TRADE_NAMES) assert.ok(name && targets.length && targets.every((t) => /^[A-Z][a-z]+( [a-z-]+)?$/.test(t)), name);
});

test("a trade name finds its species, says so, and stands behind scientific names", () => {
  const e = entries([row("1", "Paracheirodon innesi", 900), row("2", "Mikrogeophagus ramirezi", 90), row("3", "Betta splendens", 50), row("4", "Betta imbellis", 500), row("5", "Ancistrus cirrhosus", 9)]);
  const neon = searchTaxa(e, "neon tetra", 5)[0];
  assert.deepEqual([neon.label, neon.detail, neon.speciesKeys], ["Neon tetra", "trade/common name → Paracheirodon innesi", ["1"]]);
  assert.deepEqual(searchTaxa(e, "German Blue Ram", 5)[0].speciesKeys, ["2"]);
  assert.deepEqual(searchTaxa(e, "bristlenose", 5)[0].detail, "trade/common name → Ancistrus");
  assert.deepEqual(searchTaxa(e, "betta", 5).map((x) => `${x.kind} ${x.label}`).slice(0, 4), ["genus Betta", "common Betta", "species Betta imbellis", "species Betta splendens"]);
  assert.equal(searchTaxa(e, "rainbow trout", 5).length, 0, "not on this map");
  const item = speciesItems([{ label: "Neon tetra", kind: "common", detail: neon.detail, maps: [{ id: "a", title: "A" }] }], "a", () => "", 6)[0];
  assert.match(item.detail, /^trade\/common name → Paracheirodon innesi/);
});

test("the lake trout is not the brown trout, whatever a checklist lists", () => {
  const e = entries([row("1", "Salmo trutta", 9, ["lake trout", "brown trout"])], { "lake trout": "1", "brown trout": "1" });
  assert.deepEqual(searchTaxa(e, "lake trout", 5), []);
  assert.deepEqual(searchTaxa(e, "brown trout", 5)[0].speciesKeys, ["1"]);
});

test("a genus typed in full brings its species, not genera that only begin so", () => {
  const maps = [{ id: "a", title: "A", entries: entries([row("9", "Salmostoma bacaila", 5), row("8", "Salmonella x", 5), row("7", "Garra lambari", 3)], { "salmo lambari": "7" }) },
    { id: "b", title: "B", entries: entries([row("1", "Salmo trutta", 900), row("2", "Salmo salar", 800), row("3", "Salmo carpio", 7), row("4", "Salmo ohridanus", 6)]) }];
  const rows = speciesInMaps(rankHits(otherHits(maps, searchTaxa, "Salmo", PER_MAP, 400), "Salmo"), 6);
  assert.deepEqual(rows.slice(0, 5).map((r) => r.label), ["Salmo", "Salmo trutta", "Salmo salar", "Salmo carpio", "Salmo ohridanus"]);
});

test("the blue gularis and the golden pheasant, which the Catalogue of Life has crossed", () => {
  const rows = [row("PVKV", "Callopanchax occidentalis", 93, ["golden pheasant panchax", "Blue Gularis", "Golden Pheasant"]), row("6JS56", "Fundulopanchax sjostedti", 17, ["Golden Pheasant Gularis", "blue gularis"])];
  const aliases = { "golden pheasant": "PVKV", "golden pheasant gularis": "6JS56", "golden pheasant panchax": "PVKV" };
  assert.deepEqual(commonNames(rows[0], true), { main: "Golden pheasant panchax", others: ["Golden Pheasant"] });
  assert.deepEqual(commonNames(rows[1], true), { main: "Blue gularis", others: [] });
  const e = entries(rows, aliases), found = (q: string) => [...new Set(searchTaxa(e, q, 9).flatMap((x) => x.speciesKeys))];
  assert.deepEqual(found("blue gularis"), ["6JS56"]);
  assert.deepEqual(found("golden pheasant"), ["PVKV"]);
  const bag = bagIndex({ species: rows }, { aliases });
  assert.deepEqual([bag.aliases.get("blue gularis"), bag.aliases.get("golden pheasant")], ["6JS56", "PVKV"]);
});
