// Stage 9 unit tests for src/frontend/explore.ts (pure helpers; run with Node >= 22.18 type stripping).
import { test } from "node:test";
import assert from "node:assert/strict";
import { commonNames as cn15, buildTaxonEntries as bte15 } from "../src/frontend/explore.ts";
import {
  BASEMAPS,
  KEY_LETTERS,
  MAX_KEY_SPECIES,
  OTHER_SPECIES_COLOR,
  assignSpeciesKey,
  basemapLayers,
  basemapSources,
  buildTaxonEntries,
  colorExpression,
  groupBySpecies,
  letterExpression,
  normalizeAlias,
  normalizeCatalog,
  pickDataset,
  searchTaxa,
  speciesLinks,
  environmentLabels,
  indexGroup,
  spellingDistance,
  latinEndingForms,
  fuzzyLimit,
  selectionBounds,
  selectionFilter,
  synonymsByKey,
  bestSynonyms,
} from "../src/frontend/explore.ts";

const index = {
  species: [
    { key: 1, name: "Aphanius fasciatus", family: "Aphaniidae", genus: "Aphanius", iucn: "LC", occurrence_count: 40, vernacular: ["Mediterranean killifish"], bbox: [0, 30, 20, 45] },
    { key: 2, name: "Aphanius iberus", family: "Aphaniidae", genus: "Aphanius", iucn: "EN", occurrence_count: 90, vernacular: [], bbox: [-5, 36, 3, 42] },
    { key: 3, name: "Gambusia affinis", family: "Poeciliidae", genus: "Gambusia", iucn: "LC", occurrence_count: 1000, vernacular: ["Western mosquitofish"] },
    { key: 4, name: "Gambusia holbrooki", family: "Poeciliidae", genus: "Gambusia", iucn: "LC", occurrence_count: 1000, vernacular: [] },
  ],
};
const aliases = {
  aliases: {
    "aphanius fasciatus": 1, "lebias fasciata": 1, "mediterranean killifish": 1, "aphanius iberus": 2,
    "gambusia affinis": 3, "heterandria affinis": 3, "western mosquitofish": 3, "gambusia holbrooki": 4,
  },
};

test("normalizeAlias folds accents, case and spacing", () => {
  assert.equal(normalizeAlias("  Aphanius  FASCIÁTUS "), "aphanius fasciatus");
  assert.equal(normalizeAlias("Xiphophorus ×hybrid"), "xiphophorus xhybrid");
});

test("search ranks exact and prefix matches, families and genera first", () => {
  const entries = buildTaxonEntries(index, aliases);
  const kinds = new Set(entries.map((e) => e.kind));
  assert.deepEqual([...kinds].sort(), ["common", "family", "genus", "species", "synonym"]);
  const aph = searchTaxa(entries, "aph", 10);
  assert.equal(aph[0].kind, "family"); // Aphaniidae
  assert.equal(aph[0].label, "Aphaniidae");
  assert.deepEqual(aph[0].speciesKeys.sort(), [1, 2]);
  assert.equal(aph[1].kind, "genus");
  const syn = searchTaxa(entries, "lebias", 5);
  assert.equal(syn[0].kind, "synonym");
  assert.equal(syn[0].label, "Lebias fasciata");
  assert.match(syn[0].detail, /synonym of Aphanius fasciatus/);
  const common = searchTaxa(entries, "mosquitofish", 5);
  assert.equal(common[0].kind, "common");
  assert.equal(common[0].speciesKeys[0], 3);
  assert.deepEqual(searchTaxa(entries, "a", 5), []); // too short
  assert.equal(searchTaxa(entries, "gambusia affinis", 5)[0].kind, "species");
});

test("species key: deterministic letters/colors, most-recorded first, ties by name", () => {
  const syn = synonymsByKey(aliases, index);
  assert.deepEqual(syn.get(1), ["Lebias fasciata"]); // vernacular names are not synonyms
  const key = assignSpeciesKey(index.species, syn);
  assert.deepEqual(key.map((k) => [k.letter, k.name]), [
    ["A", "Gambusia affinis"], ["B", "Gambusia holbrooki"], ["C", "Aphanius iberus"], ["D", "Aphanius fasciatus"],
  ]);
  assert.deepEqual(key[3].names, ["Aphanius fasciatus", "Lebias fasciata"]);
  assert.notEqual(key[0].color, key[1].color);
  const many = Array.from({ length: 40 }, (_, i) => ({ ...index.species[0], key: 100 + i, name: `Sp ${i}`, occurrence_count: i }));
  const big = assignSpeciesKey(many, new Map());
  assert.equal(big.length, 40); // every selected species stays in the filter
  assert.equal(big.filter((k) => k.letter).length, MAX_KEY_SPECIES);
  assert.equal(big[39].color, OTHER_SPECIES_COLOR);
  const bigFilter: any = selectionFilter(big, new Set(), true);
  assert.equal(bigFilter[0], "in");
  assert.equal(bigFilter[2][1].length, 40);
  const bigColor: any = colorExpression(big, true, "#000");
  assert.equal(bigColor.length, 1 + 2 * MAX_KEY_SPECIES + 1);
  assert.equal(bigColor[bigColor.length - 1], OTHER_SPECIES_COLOR);
  assert.equal(KEY_LETTERS.length, MAX_KEY_SPECIES);
});

test("MapLibre expressions: speciesKey mode and name-prefix mode", () => {
  const key = assignSpeciesKey(index.species.slice(0, 2), synonymsByKey(aliases, index));
  const byKey = selectionFilter(key, new Set(), true);
  assert.deepEqual(byKey, ["in", ["to-string", ["get", "speciesKey"]], ["literal", ["2", "1"]]]);
  // Stage 11: Catalogue of Life XR keys are alphanumeric strings, including in search entries.
  const colEntries = buildTaxonEntries(
    { species: [{ key: "D559C", name: "Apricaphanius iberus", family: "Aphaniidae", genus: "Apricaphanius", iucn: "NT", occurrence_count: 1219, vernacular: [] }] },
    { aliases: { "aphanius iberus": "D559C", "apricaphanius iberus": "D559C" } });
  assert.deepEqual(searchTaxa(colEntries, "aphanius ib", 5).map((e) => [e.kind, e.label, e.speciesKeys]), [["synonym", "Aphanius iberus", ["D559C"]], ["species", "Apricaphanius iberus", ["D559C"]]]);
  assert.deepEqual(searchTaxa(colEntries, "apricaph", 5).map((e) => e.kind), ["genus", "species"]);
  const capybara = buildTaxonEntries({ species: [{ key: "6MK7J", name: "Hydrochoerus hydrochaeris", family: "Caviidae", genus: "Hydrochoerus", iucn: "LC", occurrence_count: 9, vernacular: ["Capybara", "Greater capybara"] }] }, { aliases: {} });
  assert.deepEqual(searchTaxa(capybara, "capybara", 5).map((e) => e.label), ["capybara"], "one everyday name for a species");
  const colKeys: any = selectionFilter([{ key: "D559C", name: "Apricaphanius iberus", letter: "A", color: "#000", count: 1, names: [] },
    { key: "335", name: "x", letter: "B", color: "#111", count: 1, names: [] }], new Set(), true);
  assert.deepEqual(colKeys, ["in", ["to-string", ["get", "speciesKey"]], ["literal", ["D559C", "335"]]]);
  const byName: any = selectionFilter(key, new Set([2]), false);
  // Aphanius fasciatus via accepted name or synonym, matched as a whole-word prefix of scientificName
  assert.equal(byName[0], "any");
  assert.equal(byName.length, 2); // only Aphanius fasciatus is shown
  assert.deepEqual(byName[1], ["any",
    ["==", ["index-of", "Aphanius fasciatus ", ["concat", ["get", "scientificName"], " "]], 0],
    ["==", ["index-of", "Lebias fasciata ", ["concat", ["get", "scientificName"], " "]], 0]]);
  assert.deepEqual(selectionFilter(key, new Set([1, 2]), true), ["==", 1, 0]);
  assert.equal(selectionFilter([], new Set(), true), null);
  const color: any = colorExpression(key, true, "#000");
  assert.equal(color[0], "case");
  assert.equal(color[color.length - 1], "#000");
  assert.equal(colorExpression([], true, "#000"), "#000");
  const letters: any = letterExpression(key, true);
  assert.equal(letters[2], "A");
});

test("bounds union and grouped tooltip", () => {
  assert.deepEqual(selectionBounds(index.species.slice(0, 2)), [-5, 30, 20, 45]);
  assert.equal(selectionBounds(index.species.slice(2)), null);
  const key = assignSpeciesKey(index.species, synonymsByKey(aliases, index));
  const groups = groupBySpecies([
    { properties: { speciesKey: 3, scientificName: "Gambusia affinis (Baird & Girard, 1853)", count: 2 } },
    { properties: { scientificName: "Heterandria affinis Baird & Girard", count: 1 } },
    { properties: { scientificName: "Lebias fasciata Valenciennes" } },
    { properties: { scientificName: "Poecilia reticulata" } },
  ], key);
  assert.deepEqual(groups.map((g) => [g.label, g.letter, g.count]), [
    ["Gambusia affinis", "A", 3], // accepted name + synonym grouped together
    ["Aphanius fasciatus", "D", 1],
    ["Poecilia reticulata", "", 1],
  ]);
  const gaff = groups.find((g) => g.label === "Gambusia affinis");
  assert.equal(gaff?.count, 3); // accepted name + synonym grouped together
});

test("dataset catalog: default first, unsafe paths dropped, URL choice honored", () => {
  const entries = normalizeCatalog({ datasets: [
    { id: "willamette", title: "All species: Willamette", manifest_path: "/releases/datasets/willamette/manifest.json", version: "v0.2.0" },
    { id: "evil", title: "x", manifest_path: "https://evil.example/manifest.json" },
    { id: "dots", title: "y", manifest_path: "/releases/../secret.json" },
  ] });
  assert.deepEqual(entries.map((e) => e.id), ["default", "willamette"]);
  assert.equal(entries[0].manifest_path, "/releases/manifest.json");
  assert.equal(pickDataset(entries, "willamette").id, "willamette");
  assert.equal(pickDataset(entries, "nope").id, "default");
  assert.equal(pickDataset(normalizeCatalog(null), null).id, "default");
});

test("basemaps: every layer has a source and exactly one is visible", () => {
  const sources = basemapSources();
  const layers = basemapLayers("satellite");
  assert.equal(layers.length, BASEMAPS.length);
  for (const l of layers) assert.ok(sources[l.source], l.source);
  assert.deepEqual(layers.filter((l) => l.layout.visibility === "visible").map((l) => l.id), ["basemap-satellite"]);
  assert.equal(basemapLayers("none").filter((l) => l.layout.visibility === "visible").length, 0);
  for (const b of BASEMAPS) assert.ok(b.attribution.length > 20 && b.tiles[0].startsWith("https://"), b.id);
});

test("Stage 11 name matching ported from Fish Taxonomy Highlighter", () => {
  const index = { species: [
    { key: "A1", name: "Aphyosemion spurrelli", family: "Nothobranchiidae", genus: "Aphyosemion", iucn: "", occurrence_count: 3, vernacular: [] },
    { key: "A2", name: "Aphyosemion bivittatum", family: "Nothobranchiidae", genus: "Aphyosemion", iucn: "LC", occurrence_count: 9, vernacular: [] },
    { key: "A3", name: "Aplocheilus lineatus", family: "Aplocheilidae", genus: "Aplocheilus", iucn: "LC", occurrence_count: 50, vernacular: ["Striped panchax"] },
    { key: "A4", name: "Nothobranchius guentheri", family: "Nothobranchiidae", genus: "Nothobranchius", iucn: "", occurrence_count: 7, vernacular: [] },
  ] };
  const entries = buildTaxonEntries(index, { aliases: { "striped panchax": "A3" } });
  const top = (q: string) => { const r = searchTaxa(entries, q, 3)[0]; return r ? [r.label, r.hint || ""] : null; };
  assert.deepEqual(top("Aphyosemion spurelli"), ["Aphyosemion spurrelli", "reviewed spelling"]);
  assert.deepEqual(top("Aphyosemion (Chromaphyosemion) bivittatum"), ["Aphyosemion bivittatum", ""]);
  assert.deepEqual(top("Nothobranchius günthéri"), ["Nothobranchius guentheri", ""]); // diacritics fold
  assert.deepEqual(top("Aplocheilus lineata"), ["Aplocheilus lineatus", "Latin ending variant"]);
  assert.deepEqual(top("Aplocheilus lineatsu"), ["Aplocheilus lineatus", "spelling suggestion"]);
  assert.equal(top("zzzz qqqq"), null);
  assert.equal(spellingDistance("lineatus", "lineatsu", 2), 1); // neighbouring swap is one edit
  assert.equal(spellingDistance("abc", "abcdef", 2), 3);
  assert.deepEqual(latinEndingForms("lineatus"), ["lineatum", "lineata"]);
  assert.equal(fuzzyLimit("abcd"), 0);
  assert.equal(normalizeAlias("Æquidens Straße"), "aequidens strasse");
});

test("Stage 11 reference links, environment labels and dataset group", () => {
  const fish = speciesLinks({ key: "D559C", name: "Apricaphanius iberus", iucn: "NT" }, "col", "Actinopterygii");
  assert.deepEqual(fish.map((l: any) => l.label), ["Catalogue of Life", "GBIF", "FishBase", "IUCN Red List", "Catalog of Fishes: Apricaphanius", "BHL"]); // BHL 2026-12-14
  assert.equal(fish[1].url, "https://www.gbif.org/taxon/D559C");
  assert.equal(fish[2].url, "https://www.fishbase.se/summary/Apricaphanius-iberus.html");
  const frog = speciesLinks({ key: "49SSQ", name: "Oophaga pumilio", iucn: "LC", inat_taxon_id: 22191 }, "col", "Amphibia");
  assert.deepEqual(frog.map((l: any) => l.label), ["Catalogue of Life", "GBIF", "AmphibiaWeb", "iNaturalist", "IUCN Red List", "BHL"]);
  const legacy = speciesLinks({ key: 2348049, name: "Aphanius iberus", iucn: "NE" }, "gbif_backbone", "");
  assert.deepEqual(legacy.map((l: any) => [l.label, l.url]), [["GBIF", "https://www.gbif.org/species/2348049"], ["BHL", "https://www.biodiversitylibrary.org/name/Aphanius_iberus"]]);
  assert.deepEqual(environmentLabels(["freshwater", "brackish"]), ["Freshwater", "Brackish"]);
  assert.equal(indexGroup({ group: "Amphibia" }), "Amphibia");
  assert.equal(indexGroup({ taxon: { name: "Cyprinodontiformes" } }), "Actinopterygii");
  assert.equal(indexGroup({}), "");
});

test("Stage 16: datasets grouped by theme", async () => {
  const { groupDatasets } = await import("../src/frontend/explore.ts");
  const entries = normalizeCatalog({ datasets: [
    { id: "default", title: "Killifish", manifest_path: "/releases/manifest.json", theme: "Fishes" },
    { id: "invasive-watch", title: "Watch list", manifest_path: "/releases/datasets/invasive-watch/manifest.json", theme: "Invasive species" },
    { id: "dendrobatidae", title: "Dart frogs", manifest_path: "/releases/datasets/dendrobatidae/manifest.json", theme: "Amphibians" },
    { id: "cichlidae", title: "Cichlids", manifest_path: "/releases/datasets/cichlidae/manifest.json", theme: "Fishes" },
    { id: "old", title: "Old one", manifest_path: "/releases/datasets/old/manifest.json" },
  ] });
  const g = groupDatasets(entries);
  assert.deepEqual(g.map(([t, l]) => [t, l.map((e) => e.id)]),
    [["Fishes", ["default", "cichlidae"]], ["Amphibians", ["dendrobatidae"]], ["Invasive species", ["invasive-watch"]], ["Other", ["old"]]]);
  // A catalog without any themes stays one plain list.
  const plain = groupDatasets(normalizeCatalog({ datasets: [{ id: "default", title: "A", manifest_path: "/releases/manifest.json" },
    { id: "b", title: "B", manifest_path: "/releases/datasets/b/manifest.json" }] }));
  assert.deepEqual(plain.map(([t, l]) => [t, l.length]), [["", 2]]);
  assert.equal(entries.find((e) => e.id === "dendrobatidae")!.theme, "Amphibians");
});

test("large families are colored by genus; small ones and genera keep species letters (2026-12-13)", async () => {
  const X = await import("../src/frontend/explore.ts");
  const rows: any[] = [];
  for (let i = 0; i < 12; i++) rows.push({ key: i, name: `${i < 8 ? "Fundulus" : i < 11 ? "Lucania" : "Adinia"} sp${i}`, family: "Fundulidae", occurrence_count: 100 - i });
  assert.equal(X.useGenusKey("family", rows), true);
  assert.equal(X.useGenusKey("family", rows.slice(0, 10)), false, "ten or fewer species keep letters");
  assert.equal(X.useGenusKey("genus", rows), false);
  assert.equal(X.useGenusKey("family", rows.slice(0, 8).concat(rows.slice(0, 8).map((r) => ({ ...r, key: r.key + 100 })))), false, "one genus only");
  const k = X.assignGenusKey(rows, new Map());
  assert.equal(k.length, 12);
  assert.ok(k.every((e: any) => e.letter === "" && e.genus));
  const fund = k.filter((e: any) => e.genus === "Fundulus");
  assert.equal(new Set(fund.map((e: any) => e.color)).size, 1, "one color per genus");
  assert.notEqual(fund[0].color, k.find((e: any) => e.genus === "Lucania")!.color);
  const g = X.keyGenera(k);
  assert.deepEqual(g.map((x: any) => x.genus), ["Fundulus", "Lucania", "Adinia"]);
  assert.equal(g[0].keys.length, 8);
  const expr = X.colorExpression(k, true, "#000");
  assert.equal(expr[0], "case");
  assert.equal(expr.length, 1 + 2 * 12 + 1, "every species of a colored genus is matched");
  assert.equal(X.letterExpression(k, true), "", "no letters on the dots");
});

// 2026-12-15: ranked common names
test("common names: the main name only from ranked indexes, and in the species search detail", () => {
  const row = { key: 1, name: "Lepisosteus osseus", family: "Lepisosteidae", vernacular: ["Longnose gar", "Billy Gar", "Champy"], occurrence_count: 3 };
  assert.deepEqual(cn15(row, true), { main: "Longnose gar", others: ["Billy Gar", "Champy"] });
  assert.deepEqual(cn15(row, false), { main: "", others: ["Longnose gar", "Billy Gar", "Champy"] });
  assert.deepEqual(cn15({ name: "x" }, true), { main: "", others: [] });
  const ranked = bte15({ vernacular_order: "ranked", species: [row] }, null).find((e: any) => e.kind === "species");
  assert.match(ranked!.detail, /^Longnose gar · Lepisosteidae/);
  const old = bte15({ species: [row] }, null).find((e: any) => e.kind === "species");
  assert.match(old!.detail, /^Lepisosteidae/);
});

test("common names: the query as the last word ranks with prefixes; ties go to the species with more records", async () => {
  const { buildTaxonEntries, searchTaxa } = await import("../src/frontend/explore.ts");
  const species = [
    { key: 1, name: "Channa argus", family: "Channidae", genus: "Channa", occurrence_count: 7727, vernacular: ["Northern snakehead"] },
    { key: 2, name: "Channa micropeltes", family: "Channidae", genus: "Channa", occurrence_count: 900, vernacular: ["Giant snakehead"] },
    { key: 3, name: "Betta channoides", family: "Osphronemidae", genus: "Betta", occurrence_count: 12, vernacular: ["Snakehead betta"] },
    { key: 4, name: "Channa bleheri", family: "Channidae", genus: "Channa", occurrence_count: 30, vernacular: ["Blotched snakehead"] },
  ];
  const aliases = { aliases: { "northern snakehead": 1, "giant snakehead": 2, "snakehead betta": 3, "blotched snakehead": 4 } };
  const hits = searchTaxa(buildTaxonEntries({ species }, aliases), "snakehead", 3).map((e: any) => e.label);
  assert.deepEqual(hits, ["Snakehead", "Northern snakehead", "Giant snakehead"]); // the trade name for the genus first (tradenames.ts)
  // a prefix of a word still counts as before, after the whole-word matches
  assert.ok(searchTaxa(buildTaxonEntries({ species }, aliases), "snakehead", 6).map((e: any) => e.label).includes("snakehead betta"));
});

test("fits leave out a few-record species' stray records", async () => {
  const { mainRecordsBounds } = await import("../src/frontend/explore.ts");
  const row = (n: number, bbox: number[]) => ({ key: n, name: "", family: "", genus: "", iucn: "", occurrence_count: n, vernacular: [], bbox });
  const wa = [row(101, [-13, 6, -9, 10]), row(60, [-14, 7, -10, 9.5]), row(17, [-11, 5, -7, 7]), row(3, [-12, 7, 20, 52]), row(1, [-11, 7, -11, 7])];
  assert.deepEqual(mainRecordsBounds(wa as any), [-14, 5, -7, 10]); // Europe left out
  assert.deepEqual(mainRecordsBounds([row(3, [-12, 7, 20, 52])] as any), [-12, 7, 20, 52]); // one species: its box
  assert.deepEqual(mainRecordsBounds([row(0, [0, 0, 1, 1]), row(0, [2, 2, 3, 3])] as any), [0, 0, 3, 3]);
  assert.equal(mainRecordsBounds([] as any), null);
});

test("fits keep to the home region", async () => {
  const { regionFitBounds } = await import("../src/frontend/explore.ts");
  const doc = { countries: [
    { code: "US", continent: "NA", bbox: [-125, 24, -66, 49], species: [{ key: "FH", count: 9000 }, { key: "LG", count: 3000 }] },
    { code: "CA", continent: "NA", bbox: [-80, 42, -52, 50], species: [{ key: "FH", count: 500 }] },
    { code: "ES", continent: "EU", bbox: [-9, 36, 3, 43], species: [{ key: "FH", count: 300 }] },
    { code: "BR", continent: "SA", bbox: [-73, -33, -35, 5], species: [{ key: "RV", count: 400 }] },
    { code: "PA", continent: "NA", bbox: [-83, 7, -77, 10], species: [{ key: "RV", count: 300 }] },
    { code: "TR", continent: "AS", bbox: [26, 36, 44, 42], species: [{ key: "AP", count: 500 }] },
    { code: "GR", continent: "EU", bbox: [20, 35, 28, 41], species: [{ key: "AP", count: 500 }] },
  ] };
  // Fundulus: Iberia left out
  assert.deepEqual(regionFitBounds(["FH"], doc, [-100, 24, 3, 50]), [-100, 24, -52, 50]);
  // the Americas are one region: Panama and Brazil stay together
  assert.deepEqual(regionFitBounds(["RV"], doc, [-83, -33, -35, 10]), [-83, -33, -35, 10]);
  // spread over regions: no clip
  assert.deepEqual(regionFitBounds(["AP"], doc, [20, 35, 44, 42]), [20, 35, 44, 42]);
  // no file: unchanged
  assert.deepEqual(regionFitBounds(["FH"], null, [1, 2, 3, 4]), [1, 2, 3, 4]);
});

test("2026-12-24: usual names first, and a name several species carry finds the one usually called so", () => {
  const index = { vernacular_order: "ranked", species: [
    { key: "A", name: "Salmo trutta", family: "Salmonidae", genus: "Salmo", vernacular: ["lake trout", "brown trout"], occurrence_count: 9 },
    { key: "B", name: "Salvelinus namaycush", family: "Salmonidae", genus: "Salvelinus", vernacular: ["Lake Charr", "lake trout"], occurrence_count: 5 },
    { key: "C", name: "Aus bus", family: "X", genus: "Aus", vernacular: ["spotted thing"] }, { key: "D", name: "Aus cus", family: "X", genus: "Aus", vernacular: ["spotted thing"] }] };
  const entries = buildTaxonEntries(index, { aliases: { "brown trout": "A" } });
  assert.match(entries.find((e) => e.label === "Salmo trutta")!.detail, /^Brown trout/);
  assert.deepEqual(searchTaxa(entries, "lake trout", 5)[0].speciesKeys, ["B"]);
  assert.deepEqual(searchTaxa(entries, "spotted thing", 5)[0].speciesKeys, ["C", "D"]);
});

test("crosses stand after the species, without a letter (2026-12-25)", async () => {
  const { assignGenusKey, assignSpeciesKey, isHybrid } = await import("../src/frontend/explore.ts");
  const row = (key: number, name: string, n: number): any => ({ key, name, genus: name.split(" ")[0], occurrence_count: n });
  const rows = [row(1, "Salmo trutta × Salvelinus fontinalis", 900), row(2, "Salmo trutta", 50), row(3, "Salmo salar", 40)];
  assert.ok(isHybrid(rows[0]) && !isHybrid(rows[1]));
  for (const assign of [assignGenusKey, assignSpeciesKey]) {
    const key = assign(rows, new Map());
    assert.equal(key.length, 3);
    assert.equal(key[2].hybrid, true);
    assert.equal(key[2].letter, "");
    assert.ok(!key[0].hybrid && !key[1].hybrid);
  }
});

test("older genera come first among the other names, misspellings last", () => {
  assert.deepEqual(bestSynonyms(["Oreochromis nilotics", "Chromis guentheri", "Tilapia nilotica", "Oreochromis niloticus baringoensis"], "Oreochromis niloticus"),
    ["Tilapia nilotica", "Chromis guentheri", "Oreochromis niloticus baringoensis", "Oreochromis nilotics"]);
});

test("the dots of a family can be colored by genus or by species, as asked", async () => {
  const X: any = await import("../src/frontend/explore.ts");
  const rows: any[] = Array.from({ length: 30 }, (_, i) => ({ key: i + 1, name: `${i < 28 ? "Mastacembelus" : "Macrognathus"} sp${i}`,
    genus: i < 28 ? "Mastacembelus" : "Macrognathus", occurrence_count: 100 - i }));
  assert.equal(X.keyColouring("family", rows, ""), "genus", "a large family starts by genus");
  assert.equal(X.keyColouring("family", rows, "species"), "species", "but not when species is chosen");
  assert.equal(X.keyColouring("family", rows.slice(25), ""), "species");
  assert.equal(X.keyColouring("family", rows.slice(25), "genus"), "genus", "a small family by genus when chosen");
  assert.equal(X.keyColouring("genus", rows.slice(0, 20), "genus"), "species", "one genus cannot be told apart by genus");
  // the species on screen get the letters, though others have more records on the whole map
  const k = X.assignSpeciesKeyHere(rows, new Map([["29", 5], ["30", 9]]), new Map());
  assert.equal(k.length, 30, "every species stays in the key for the map's filter");
  assert.deepEqual(k.filter((e: any) => e.letter).map((e: any) => [e.key, e.letter, e.count]), [[30, "A", 71], [29, "B", 72]]);
  assert.ok(k.slice(2).every((e: any) => e.color === X.OTHER_SPECIES_COLOR));
  assert.deepEqual(X.assignSpeciesKeyHere(rows, new Map(), new Map()), X.assignSpeciesKey(rows, new Map()), "nothing counted yet: by the whole map");
});

import { searchExample } from "../src/frontend/explore.ts";
import { guessLabel } from "../src/frontend/storyfilm.ts";
test("the search example comes from the map that is open (2027-01-02)", () => {
  const ix = { vernacular_order: "ranked", species: [
    { key: "A", name: "Dreissena polymorpha", family: "Dreissenidae", occurrence_count: 5, vernacular: ["Zebra mussel"] },
    { key: "B", name: "Unio pictorum", family: "Unionidae", occurrence_count: 9, vernacular: [] }, { key: "C", name: "Unio crassus", family: "Unionidae", occurrence_count: 1, vernacular: [] }] };
  assert.match(searchExample(ix), /Unionidae$/);
  assert.equal(searchExample(null), "");
});
test("an answer is told in words and signs, not by color alone (2027-01-02)", () => {
  assert.equal(guessLabel("In the clay", false, true), "✓ In the clay (right answer)");
  assert.equal(guessLabel("In the clay", true, true), "✓ In the clay (your answer, right)");
  assert.equal(guessLabel("In a pool", true, false), "✗ In a pool (your answer)");
  assert.equal(guessLabel("In a pool", false, false), "In a pool");
});
