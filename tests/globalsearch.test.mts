import { test } from "node:test";
import assert from "node:assert/strict";
import { arrange, fold, mapHits, matchLevel, placeItems, safeUrl, speciesItems, storyHits } from "../src/frontend/globalsearch.ts";

const datasets = [
  { id: "default", title: "Killifish (Cyprinodontiformes): worldwide", theme: "Fishes", description: "Killifishes, livebearers and pupfishes worldwide." },
  { id: "cobitidae", title: "Spined loaches (Cobitidae)", theme: "Fishes", description: "Spined loaches of Europe and Asia." },
  { id: "nemacheilidae", title: "Stone loaches (Nemacheilidae)", theme: "Fishes", description: "Stone loaches of Europe and Asia." },
  { id: "invasive-watch", title: "Invasive freshwater fishes: watch list", theme: "Invasive species", description: "Common carp, tilapias and snakeheads." },
];

test("fold and match levels", () => {
  assert.equal(fold("Côte d’Ivoire"), "cote d ivoire");
  assert.equal(matchLevel("Spined loaches (Cobitidae)", "spined loaches (cobitidae)"), 3);
  assert.equal(matchLevel("Spined loaches (Cobitidae)", "loach"), 2, "singular finds plural");
  assert.equal(matchLevel("Spined loaches (Cobitidae)", "cobit"), 2);
  assert.equal(matchLevel("Spined loaches", "ned lo"), 1);
  assert.equal(matchLevel("Spined loaches", "carp"), 0);
  assert.equal(matchLevel("", "x"), 0);
});

test("maps: title first, then id, theme, description", () => {
  const hits = mapHits(datasets, "loaches", "cobitidae", 5);
  assert.deepEqual(hits.map((h) => h.label), ["Spined loaches (Cobitidae)", "Stone loaches (Nemacheilidae)"]);
  assert.equal(hits[0].detail, "this map");
  assert.deepEqual(hits[1].act, { type: "map", id: "nemacheilidae" });
  assert.equal(mapHits(datasets, "snakeheads", "default", 5)[0].label, "Invasive freshwater fishes: watch list");
  assert.equal(mapHits(datasets, "invasive", "default", 5).length, 1);
  assert.equal(mapHits(datasets, "zzz", "default", 5).length, 0);
});

test("stories: headline or title, then lede; links to the Stories page", () => {
  const groups = [{ question: "Where does it live?", stories: [
    { id: "club-species", lede: "The lyretail killifish in Gabon.", headline: "Why the lyretail killifish needs a warm tank" },
    { id: "cons-texas", lede: "Florida killifishes found in Texas." },
  ] }];
  const hits = storyHits(groups, (id) => (id === "cons-texas" ? "Florida killifishes in Texas" : ""), "killifish", 5);
  assert.equal(hits.length, 2);
  assert.deepEqual(hits.map((h) => h.act.url), ["/stories.html#cons-texas", "/stories.html#club-species"], "equal scores: by title");
  assert.equal(hits[1].detail, "Where does it live?");
  const gabon = storyHits(groups, () => "", "Gabon", 5);
  assert.equal(gabon.length, 1, "found by its lede");
  assert.equal(gabon[0].label, "Why the lyretail killifish needs a warm tank");
  assert.equal(storyHits(groups, () => "", "Texas", 5)[0].label, "cons-texas", "no title: falls back to the id");
});

test("species rows: on this map selects; elsewhere opens the first other map", () => {
  const rows = [
    { label: "Channa argus", kind: "species", maps: [{ id: "invasive-watch", title: "this map" }, { id: "gouramis", title: "Gouramis and snakeheads" }] },
    { label: "Cobitis", kind: "genus", maps: [{ id: "cobitidae", title: "Spined loaches" }] },
    { label: "Cobitidae", kind: "family", maps: [{ id: "a", title: "A" }, { id: "b", title: "B" }, { id: "c", title: "C" }, { id: "d", title: "D" }, { id: "e", title: "E" }] },
  ];
  const items = speciesItems(rows, "invasive-watch", (id, kind, label) => `/?dataset=${id}&taxon=${kind}:${label}`, 10);
  assert.deepEqual(items[0].act, { type: "taxon", label: "Channa argus" });
  assert.equal(items[0].detail, "species · this map; also on Gouramis and snakeheads");
  assert.equal(items[0].italic, true);
  assert.deepEqual(items[1].act, { type: "url", url: "/?dataset=cobitidae&taxon=genus:Cobitis" });
  assert.equal(items[2].detail, "family · on A, B, C and 2 more");
  assert.equal(items[2].italic, false);
  assert.equal(speciesItems(rows, "x", () => "", 1).length, 1);
});

test("places, arrange and safe links", () => {
  const p = placeItems([{ code: "US-TX", kind: "state", name: "Texas", type: "State", countryName: "United States", species_count: 1234 },
    { code: "MX", kind: "country", name: "Mexico", species_count: 30 }], 5);
  assert.equal(p[0].detail, "State · United States · 1,234 species on this map");
  assert.deepEqual(p[1].act, { type: "country", code: "MX" });
  const order = arrange([{ group: "stories", label: "s", detail: "", act: {} }, { group: "species", label: "a", detail: "", act: {} },
    { group: "places", label: "p", detail: "", act: {} }]);
  assert.deepEqual(order.map((g) => g.title), ["Species, genera and families", "Countries and states", "Map stories"]);
  assert.equal(safeUrl("/stories.html#x", "https://basinmap.org"), "https://basinmap.org/stories.html#x");
  assert.equal(safeUrl("https://evil.example/x", "https://basinmap.org"), "");
  assert.equal(safeUrl("javascript:alert(1)", "https://basinmap.org"), "");
});
