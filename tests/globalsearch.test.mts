import { test } from "node:test";
import assert from "node:assert/strict";
import { afterDrawing, arrange, fold, mapHits, markBest, matchLevel, placeItems, safeUrl, searchKeyHint, speciesItems, storyHits, wantsWatersheds, watershedItems } from "../src/frontend/globalsearch.ts";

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

// 2026-12-21: HUC-8 watersheds and the ⌘K hint

test("watersheds only on US maps, and only for a code's digits or a name", () => {
  assert.equal(wantsWatersheds("1709", true), true);
  assert.equal(wantsWatersheds("17-09 0003", true), true);
  assert.equal(wantsWatersheds("Willamette", true), true);
  assert.equal(wantsWatersheds("Willamette", false), false);
  assert.equal(wantsWatersheds("ab", true), false);
  assert.equal(wantsWatersheds("1", true), false);
  assert.equal(wantsWatersheds("123456789", true), false);
});

test("watershed results: name, code and states; grouped after places", () => {
  const items = watershedItems([{ code: "17090003", name: "Upper Willamette", states: "OR", bbox: [-123, 43.5, -122, 44.5] },
    { code: "17090004", name: "", states: "", bbox: [] }], 4);
  assert.deepEqual(items.map((i) => [i.label, i.detail]), [["Upper Willamette", "US watershed (USGS HUC-8 17090003) · OR"], ["17090004", "US watershed (USGS HUC-8 17090004)"]]);
  assert.equal(items[0].act.type, "huc");
  const order = arrange([...items, { group: "places", label: "Oregon", detail: "", act: {} }, { group: "stories", label: "S", detail: "", act: {} }]).map((g) => g.title);
  assert.deepEqual(order, ["Countries and states", "US watersheds (HUC-8)", "Map stories"]);
});

test("the keyboard hint follows the platform", () => {
  assert.equal(searchKeyHint("MacIntel"), "⌘K");
  assert.equal(searchKeyHint("macOS"), "⌘K");
  assert.equal(searchKeyHint("Win32"), "Ctrl K");
  assert.equal(searchKeyHint(""), "Ctrl K");
});

test("letters typed quickly are looked up once, and Enter does not wait", async () => {
  const got: string[] = [];
  const typed = afterDrawing();
  for (const q of ["s", "sa", "sal"]) typed.ask(() => got.push(q));
  assert.deepEqual(got, [], "the letter is drawn first");
  await new Promise((done) => setTimeout(done, 200));
  assert.deepEqual(got, ["sal"]);
  typed.ask(() => got.push("salmo"));
  typed.now();
  typed.now();
  await new Promise((done) => setTimeout(done, 200));
  assert.deepEqual(got, ["sal", "salmo"]);
});

test("what bears the very name typed comes first: a fish, then the river, then the place; never a person (2026-12-28)", () => {
  const it = (group: any, label: string, more: any = {}) => ({ group, label, detail: "", act: {}, ...more });
  const order = (q: string, items: any[]) => arrange(markBest(items, q)).map((g) => [g.title, ...g.items.map((i) => i.label)]);
  assert.deepEqual(order("Mississippi", [it("species", "Mississippi paddlefish"), it("maps", "Mooneyes"), it("places", "Mississippi"), it("basins", "Mississippi and Missouri: the whole basin", { best: 1 })]), [
    ["Best match", "Mississippi and Missouri: the whole basin", "Mississippi"], ["Species, genera and families", "Mississippi paddlefish"], ["Maps", "Mooneyes"]]);
  assert.deepEqual(order("betta", [it("species", "Betta"), it("species", "Betta splendens"), it("pages", "Mulyadi Tjoa Hong Tjai")]).map((g) => g[1]), ["Betta", "Betta splendens", "Mulyadi Tjoa Hong Tjai"]);
  assert.equal(order("Amazonas", Array(4).fill(it("places", "Amazonas")))[0].length, 3, "two of the four states");
  assert.equal(order("kunzi", [it("species", "Kunzi", { guess: true }), it("maps", "M")])[0][0], "Maps", "a guess is never the best match");
});
