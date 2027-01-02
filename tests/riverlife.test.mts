import { lakeHits, lakesAt, pageOfHit, riverHits, townHits } from "../src/frontend/riverask.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LIFE_GROUPS, countLabels, isLabel, labelId, labelName, atRisk, countStandings, fromElsewhere, groupOf, groupsHere, knownIn, lifeSaid, lifeSummary, maybeRenamed, mergeLife, perDecade, standingOf, threatSplit, threatText, timeStory, yearsText } from "../src/frontend/riverlife.ts";

const lite = { species: { A1: ["Bluegill", "US ZA"], B1: ["Large-mouth bass", "US"], B2: ["Large-mouth black bass"], C1: ["Common carp", "US!"], D1: ["Fallfish"], E1: ["Old mussel"], F1: ["", "", "7"] } };
const sp = (taxonKey: string, scientificName: string, count: number, firstYear: number | null, lastYear: number | null, more: any = {}) => ({ taxonKey, scientificName, count, firstYear, lastYear, iucnRedListCategory: "LC", family: "F", ...more });
const entry = (species: any[], n: number, histogram: any = {}) => ({ basin: { occurrence_count: n }, countries: { US: n }, temporal_histogram: histogram, species });
const POTOMAC = "7060041400";
const lists = [
  { id: "invasive-watch", title: "Watch", entry: entry([sp("C1", "Cyprinus carpio", 9, 1900, 2020)], 9) },
  { id: "centrarchidae", title: "Sunfishes", entry: entry([sp("A1", "Lepomis macrochirus", 30, 1910, 2026), sp("B1", "Micropterus salmoides", 20, 1854, 2010, { est: { native: 2, introduced: 18 } }), sp("B2", "Micropterus nigricans", 10, 2007, 2026, { iucnRedListCategory: "NE" })], 61, { 1854: 1, 2007: 30, 2026: 30 }) },
  { id: "cyprinidae", title: "Carps", entry: entry([sp("C1", "Cyprinus carpio", 9, 1900, 2020), sp("D1", "Semotilus corporalis", 50, 1880, 2025)], 60, { 1880: 60 }) },
  { id: "unionida", title: "Mussels", entry: entry([sp("E1", "Elliptio antiqua", 3, 1890, 1901, { iucnRedListCategory: "CR" }), sp("F1", "Strayus farawayi", 1, null, null, { far: 1 })], 4) },
];

test("one list over all maps: each species once, renamed ones joined, the watch list adds nothing twice", () => {
  const life = mergeLife(lists, lite, POTOMAC, -77, 38.9);
  assert.deepEqual(life.species.map((s) => s.name), ["Semotilus corporalis", "Lepomis macrochirus", "Micropterus nigricans", "Cyprinus carpio", "Elliptio antiqua", "Strayus farawayi"]);
  assert.equal(life.species.length, 6);
  assert.equal(life.records, 125);
  assert.equal(life.maps, 3);
  const bass = life.species.find((s) => s.name === "Micropterus nigricans")!;
  assert.deepEqual([bass.count, bass.first, bass.last, bass.common, bass.standing, bass.iucn], [30, 1854, 2026, "Largemouth bass", "introduced", ""]); // 2027-01-02: LC was assessed for the Florida bass's name, not for this species
  assert.equal(bass.joined[0].name, "Micropterus salmoides");
  assert.match(bass.note, /2023/);
});

test("Florida keeps both names; Europe joins them, other continents do not", () => {
  assert.equal(mergeLife(lists, lite, "7060386750", -81.5, 28.1).species.length, 7);
  assert.equal(mergeLife(lists, lite, "2060000010", 2, 47).species.length, 6);
  assert.equal(mergeLife(lists, lite, "1060000010", 25, -28).species.length, 7);
});

test("where a species stands", () => {
  const s = (o: any) => sp("X", o.name || "Unknown fish", 10, 1900, 2000, o);
  assert.equal(standingOf(s({}), POTOMAC, ["US"], []).standing, "wild");
  assert.equal(standingOf(s({ est: { introduced: 3, native: 1 } }), POTOMAC, ["US"], []).standing, "introduced");
  assert.equal(standingOf(s({ est: { native: 3, introduced: 1 } }), POTOMAC, ["US"], ["US"]).standing, "wild", "publishers here say native");
  assert.equal(standingOf(s({}), POTOMAC, ["US"], ["US!"]).standing, "maybe");
  assert.equal(standingOf(s({}), POTOMAC, ["US"], ["CA"]).standing, "wild");
  assert.equal(standingOf(s({ far: 10 }), POTOMAC, ["US"], []).standing, "doubtful", "only far-off records and no source");
  assert.match(standingOf(s({ far: 10 }), POTOMAC, ["US"], []).why, /few have looked/);
  assert.equal(standingOf(s({ far: 10 }), "2060023010", ["DE"], [], "2").standing, "doubtful");
  // strays: nearly all its records are in another part of the world
  assert.equal(standingOf(s({}), "2060023010", ["DE"], [], "2").standing, "doubtful");
  assert.equal(standingOf(s({}), "2060023010", ["DE"], ["DE"], "2!").standing, "introduced");
  assert.equal(standingOf(s({}), "2060023010", ["DE"], [], "2!").standing, "doubtful", "the same mistake can be made in many basins");
  assert.equal(standingOf(s({}), "7060023010", ["US"], [], "2").standing, "wild");
  assert.equal(standingOf(s({ scientificName: "Amiopsis lepidota" }), "2030008490", ["DE"], []).standing, "doubtful");
  // one publisher's word among hundreds of records; sourced exceptions
  assert.equal(standingOf({ scientificName: "Hypseleotris klunzingeri", taxonKey: "x", count: 361, est: { introduced: 1 } }, "5060603240", ["AU"], []).standing, "wild");
  assert.equal(standingOf({ scientificName: "Ictalurus furcatus", taxonKey: "x", count: 50 }, POTOMAC, ["US"], [], "", "731801").standing, "introduced");
  assert.equal(standingOf({ scientificName: "Salvelinus fontinalis", taxonKey: "x", count: 50 }, POTOMAC, ["US"], ["US"], "", "731801").standing, "wild");
  assert.equal(standingOf(s({ far: 2 }), POTOMAC, ["US"], []).standing, "wild");
  assert.ok(fromElsewhere("Cyprinus carpio", POTOMAC) && !fromElsewhere("Cyprinus carpio", "2060000010") && !fromElsewhere("Lepomis macrochirus", POTOMAC) && !fromElsewhere("X y", POTOMAC));
});

test("the summary counts what is known to live here and says what was set aside", () => {
  const life = mergeLife(lists, lite, POTOMAC, -77, 38.9);
  assert.deepEqual(countStandings(life.species), { wild: 2, introduced: 2, maybe: 1, sea: 0, doubtful: 1 });
  assert.equal(lifeSummary(life), "5 species recorded (4 fishes; the rest are mussels): 2 presumed native, 2 introduced and 1 possibly introduced. 1 of the native ones is threatened with extinction worldwide. 1 more is an uncertain record and not counted.");
  assert.match(lifeSummary(mergeLife([], lite, POTOMAC, 0, 0)), /nobody has surveyed/);
  assert.equal(lifeSaid(life)[0], "5 species recorded (4 fishes; the rest are mussels): 2 presumed native, 2 introduced and 1 possibly introduced.");
  assert.match(lifeSaid(life)[1], /^1 of the native ones/);
  assert.deepEqual(groupsHere(life.species).map((g) => [g.id, g.n]), [["bass", 2], ["carp", 2], ["mussel", 1]]);
});

test("through time", () => {
  const life = mergeLife(lists, lite, POTOMAC, -77, 38.9);
  const t = timeStory(life);
  assert.deepEqual(t.quiet.map((s) => s.name), ["Elliptio antiqua"]);
  assert.deepEqual(t.arrived.map((s) => s.name), [], "the renamed bass is not a newcomer");
  assert.deepEqual(perDecade({ 1899: 2, 1921: 1 }), [[1890, 2], [1900, 0], [1910, 0], [1920, 1]]);
  assert.deepEqual(perDecade({}), []);
  const s = life.species.find((x) => x.name === "Elliptio antiqua")!;
  assert.deepEqual([1880, 1895, 1950].map((y) => knownIn(s, y)), ["before", "during", "after"]);
  assert.equal(yearsText({ first: 0, last: 0 }), "no date");
});

test("two names that may be one fish are pointed out, not joined", () => {
  const rows = mergeLife([lists[1]], lite, "1060000010", 25, -28).species.map((s) => ({ ...s, common: s.name.startsWith("Micropterus") ? "Black bass" : s.common }));
  assert.deepEqual(maybeRenamed(rows).map(([a, b]) => [a.name, b.name]), [["Micropterus salmoides", "Micropterus nigricans"]]);
});

test("shads, gobies and stingrays: native in one river, brought to the next", () => {
  const at = (name: string, id: string, pfaf: string, family = "") => standingOf({ scientificName: name, taxonKey: "K", family, count: 50 }, id, ["US"], ["US"], "", pfaf).standing;
  assert.equal(at("Alosa sapidissima", "7060000010", "731250"), "wild");
  assert.equal(at("Alosa sapidissima", "7060000010", "782100"), "introduced");
  assert.equal(at("Alosa pseudoharengus", "7060000010", "725810"), "introduced");
  assert.equal(at("Alosa pseudoharengus", "7060000010", "725540"), "maybe"); // Lake Ontario
  assert.equal(at("Alosa aestivalis", "7060000010", "732810"), "introduced"); // Mobile
  assert.equal(at("Alosa sapidissima", "7060000010", "732560"), "wild"); // Saint Johns
  assert.equal(at("Aplodinotus grunniens", "7060000010", "731250"), "introduced");
  assert.equal(at("Aplodinotus grunniens", "7060000010", "742100", "Sciaenidae") !== "introduced", true);
  assert.equal(at("Dorosoma petenense", "7060000010", "742100"), "wild");
  assert.equal(at("Ponticola kessleri", "2060000010", "227970"), "introduced");
  assert.equal(at("Potamotrygon amandae", "6060000010", "642590"), "introduced");
  assert.equal(at("Neogobius melanostomus", "7060000010", "725810"), "introduced");
  assert.equal(at("Neogobius melanostomus", "2060000010", "232610"), "introduced");
  assert.equal(at("Potamotrygon motoro", "6060000010", "642750"), "introduced");
  assert.equal(at("Potamotrygon motoro", "4060000010", "432100", "Potamotrygonidae"), "introduced");
});

test("sea fishes are listed, not counted", () => {
  const sp = { scientificName: "Sardinops sagax", taxonKey: "S", family: "Alosidae", count: 20000 };
  assert.equal(standingOf(sp, "7060000010", ["US"], [], "", "774100", true).standing, "sea");
  const life = mergeLife(lists, { ...lite, species: { ...lite.species, [lists[1].entry.species[0].taxonKey]: ["x", "", "", 1] } }, POTOMAC, -77, 38.9);
  const c = countStandings(life.species);
  assert.ok(c.sea <= 1);
  if (c.sea) assert.match(lifeSummary(life), /1 fish of the sea or of river mouths is not counted/);
});

test("publishers who nearly balance settle nothing", () => {
  const s = (est: any) => standingOf({ scientificName: "Aus bus", taxonKey: "K", count: 500, est }, "7060000010", ["US"], [], "", "731").standing;
  assert.equal(s({ introduced: 207, native: 204 }), "maybe");
  assert.equal(s({ introduced: 207, native: 20 }), "introduced");
});

test("a note on one fish in one river needs its source", () => {
  assert.match(riverNote("Alosa sapidissima", "731801")!.text, /1982/);
  assert.equal(riverNote("Alosa sapidissima", "731"), null);
  assert.equal(riverNote("Alosa alosa", ""), null);
  for (const n of RIVER_NOTES) { assert.match(n.url, /^https:/); if (n.more) assert.match(n.more[1], /^https:/); }
});

test("every map has a group, and so has every group id used", () => {
  const ids = new Set(LIFE_GROUPS.map((g) => g.id));
  for (const id of ["default", "cyprinidae", "shads", "sculpins", "gobies", "potamotrygonidae", "freshwater-drum"]) assert.ok(ids.has(groupOf(id, "")));
  assert.equal(groupOf("invasive-watch", "Gobiidae"), "goby");
  const file = JSON.parse(readFileSync(new URL("../src/frontend/data/species-lite.json", import.meta.url), "utf-8"));
  assert.equal(file.schema, "basinmap-species-lite/1");
  assert.ok(Object.keys(file.species).length > 5000);
});

// --- the views, the files and the rivers followed ---------------------------------------------------------------------

import { filterLife, groupChipsHtml, speciesRowHtml, standingChipsHtml } from "../src/frontend/lifeview.ts";
import { basinFile, levelOfBasin, mapsWith } from "../src/frontend/riverdata.ts";
import { basinShardPath } from "../src/frontend/types.ts";
import { newsFor, newsText, parseFollowed, snapshot } from "../src/frontend/follow.ts";
import { saidOf } from "../src/frontend/nativity.ts";
import { EXAMPLE_RIVERS, askHits } from "../src/frontend/riverask.ts";
import { addWorldNames, parseBasinNames } from "../src/frontend/basinnames.ts";
import { RIVER_NOTES, riverNote, storiesHere } from "../src/frontend/rivernotes.ts";
import { GROUP_ABOUT, groupAbout, RENAMES, checkedOf, settle } from "../src/frontend/riverlife.ts";

const esc = (s: any) => String(s).replace(/</g, "&lt;");

test("doubtful species are left out until asked for; search also finds an earlier name", () => {
  const life = mergeLife(lists, lite, POTOMAC, -77, 38.9);
  const none = { group: "", standing: "" as const, query: "" };
  assert.equal(filterLife(life.species, none).length, 5);
  assert.deepEqual(filterLife(life.species, { ...none, standing: "doubtful" }).map((s) => s.name), ["Strayus farawayi"]);
  assert.deepEqual(filterLife(life.species, { ...none, query: "salmoides" }).map((s) => s.name), ["Micropterus nigricans"]);
  assert.match(groupChipsHtml(life, none, esc), /All groups <span>5</);
  assert.match(standingChipsHtml(life, none, esc), /Uncertain record <span>1</);
  const row = speciesRowHtml({ ...life.species[0], common: "<b>" }, () => "", esc);
  assert.ok(!row.includes("<b>"), "names are escaped");
});

test("every group has a line for people who do not know it", () => {
  for (const g of LIFE_GROUPS) assert.ok(GROUP_ABOUT[g.id], g.id);
});

test("a basin known only by its number: a great river's list is not among the level 6 ones", () => {
  const m = (levels: any) => ({ current_version: "v1", layers: { basin_shards_template: "/releases/v1/basins/{hybas_id}.json", basin_levels: levels } }) as any;
  const all = m({ "03": { level: 3 }, "06": { level: 6, primary: true } });
  assert.equal(basinShardPath(all, "1030020040"), "/releases/v1/basins_l03/1030020040.json", "the Congo, found by search with lvl=06");
  assert.equal(basinShardPath(all, POTOMAC), `/releases/v1/basins/${POTOMAC}.json`);
  assert.equal(basinShardPath(all, "1080020040", "basins_l08/1060020040.json"), "/releases/v1/basins_l08/1060020040.json", "the tile's own path wins");
  assert.equal(basinShardPath(m(undefined), "1030020040"), "/releases/v1/basins/1030020040.json", "a release of one level");
});

test("where a basin's list is kept", () => {
  assert.equal(levelOfBasin(POTOMAC), "06");
  assert.equal(levelOfBasin("7990000000"), "");
  assert.equal(levelOfBasin("x"), "");
  assert.equal(basinFile("v0.1.1-percidae", POTOMAC), `/releases/v0.1.1-percidae/basins/${POTOMAC}.json`);
  assert.equal(basinFile("v1", "7030008710"), "/releases/v1/basins_l03/7030008710.json");
  assert.equal(basinFile("v1", "7080041400"), "", "a small basin needs the one around it");
  assert.equal(basinFile("v1", "7080041400", POTOMAC), `/releases/v1/basins_l08/${POTOMAC}.json`);
  assert.equal(basinFile("../x", POTOMAC), "");
});

test("a followed river: what is new, and a renamed species is not", () => {
  const before = mergeLife(lists.slice(0, 2), lite, POTOMAC, -77, 38.9);
  const now = mergeLife(lists, lite, POTOMAC, -77, 38.9);
  const river = { id: POTOMAC, parent: "", name: "Potomac", since: "2026-01-01", seen: snapshot(before, "2026-01-01") };
  const n = newsFor(river, now);
  assert.deepEqual(n.species.map((s) => s.name), ["Semotilus corporalis", "Elliptio antiqua", "Strayus farawayi"]);
  assert.equal(newsText(n), `3 species new to this river and ${now.records - before.records} new records`);
  assert.equal(newsText(newsFor({ ...river, seen: snapshot(now, "2026-01-02") }, now)), "nothing new since you last looked");
  const old = { ...river, seen: { at: "", records: now.records, species: { B1: ["Micropterus salmoides", 20, 2010] as [string, number, number] } } };
  assert.ok(!newsFor(old, now).species.some((s) => s.name === "Micropterus nigricans"));
  assert.deepEqual(parseFollowed("not json"), []);
  assert.deepEqual(parseFollowed('[{"id":"1"}]'), []);
  assert.equal(parseFollowed(JSON.stringify([river])).length, 1);
});

test("the question: the whole of a great river first, then its parts; the examples are real basins", () => {
  const read = (f: string) => JSON.parse(readFileSync(new URL(`../src/frontend/data/${f}`, import.meta.url), "utf-8"));
  const names = parseBasinNames(read("basin-names.json"));
  addWorldNames(names, read("basin-names-world.json"));
  assert.equal(askHits(names, "nile", () => "Egypt")[0].label, "Nile: the whole basin");
  assert.match(askHits(names, "seine", () => "France")[0].label, /Seine/);
  assert.equal(askHits(names, "Miño", () => "Spain")[0].label, "Minho"); // before the region that is named for its neighbours
  for (const r of EXAMPLE_RIVERS) assert.match((names.byId.get(r.id) || names.world.get(r.id))!.name, new RegExp(r.name), r.id);
});

test("only maps with records are asked, and any whose release the table does not know", () => {
  const maps = Array.from({ length: 30 }, (_, i) => ({ id: `m${i}`, version: "v1" }));
  const table = { schema: "basinmap-basin-maps/1", maps: maps.map((m) => [m.id, m.version]), basins: { 7060041400: "2.4" } }; // map 1 and map 28
  assert.deepEqual(mapsWith(table, maps, "7060041400").map((m) => m.id), ["m0", "m1", "m28"]);
  assert.deepEqual(mapsWith(table, maps, "7060000010").map((m) => m.id), ["m0"]);
  const many = Array.from({ length: 60 }, (_, i) => ({ id: `m${i}`, version: "v1" }));
  const wide = { ...table, maps: many.map((m) => [m.id, m.version]), basins: { 7060041400: "2.4.8", 7060041410: "0.0.1" } };
  assert.deepEqual(mapsWith(wide, many, "7060041400").map((m) => m.id), ["m0", "m1", "m28", "m55"]);
  assert.deepEqual(mapsWith(wide, many, "7060041410").map((m) => m.id), ["m0", "m52"]);
  assert.equal(mapsWith(table, maps.map((m) => (m.id === "m5" ? { ...m, version: "v2" } : m)), "7060041400").length, 4);
  assert.equal(mapsWith(null, maps, "7060041400").length, 30);
  assert.equal(mapsWith(table, maps, "7030000010").length, 30, "a table without level 3");
  assert.deepEqual(mapsWith({ ...table, whole: { "7030000010": "3" } }, maps, "7030000010").map((m) => m.id), ["m0", "m1"]);
  assert.equal(mapsWith(table, maps, "7080000010").length, 30, "level 8 is asked by its level 6 basin");
});

test("a town finds its river; a river of that name comes first", () => {
  const towns = { schema: "basinmap-river-towns/1", towns: [["Köln", "Cologne|Colonia", "DE", 2060023010, 963], ["Orange", "", "US", 7060000010, 140], ["Kölnberg", "", "DE", 2060023020, 100]] };
  const hits = townHits(null, "cologne", towns, (c) => c);
  assert.deepEqual(hits.exact, [{ id: "2060023010", label: "Köln (cologne)", detail: "DE" }]);
  assert.deepEqual(townHits(null, "koln", towns, (c) => c).begin.map((h) => h.label), ["Kölnberg"]);
  assert.deepEqual(townHits(null, "cologne", null, (c) => c), { exact: [], begin: [] });
  const names = parseBasinNames(JSON.parse(readFileSync(new URL("../src/frontend/data/basin-names.json", import.meta.url), "utf-8")));
  addWorldNames(names, JSON.parse(readFileSync(new URL("../src/frontend/data/basin-names-world.json", import.meta.url), "utf-8")));
  const file = JSON.parse(readFileSync(new URL("../src/frontend/data/river-towns.json", import.meta.url), "utf-8"));
  const first = (q: string) => askHits(names, q, (c) => c, file)[0].label;
  assert.deepEqual(["Lyon", "Paris", "Pittsburgh", "Orange", "Danube"].map(first), ["Lyon", "Paris", "Pittsburgh", "Orange: the whole basin", "Danube: the whole basin"]);
});

test("introduced species are not among the threatened ones", () => {
  const life = mergeLife([{ id: "cichlidae", title: "", entry: entry([sp("X1", "Oreochromis mossambicus", 5, 1990, 2020, { iucnRedListCategory: "VU" }), sp("X2", "Cichla temensis", 5, 1990, 2020, { iucnRedListCategory: "VU" })], 10) }], lite, "6060280400", -60, -2);
  assert.match(lifeSummary(life), /1 of the native ones is threatened/);
});

test("a river's own fauna: what is never native there is introduced, or doubtful when it is hardly recorded", () => {
  const at = (name: string, count: number, pfaf: string, id: string, more: any = {}) => standingOf({ scientificName: name, taxonKey: "x", count, ...more } as any, id, ["US"], [], "", pfaf);
  const columbia = (n: string, c = 40, more = {}) => at(n, c, "782", "7030014930", more).standing;
  assert.equal(columbia("Noturus gyrinus", 42, { family: "Ictaluridae" }), "introduced");
  assert.equal(columbia("Venustaconcha trabalis", 1, { map: "unionida" }), "doubtful");
  assert.equal(columbia("Gonidea angulata", 1, { map: "unionida" }), "wild");
  assert.equal(columbia("Thymallus arcticus", 721), "introduced");
  assert.equal(columbia("Ptychocheilus oregonensis"), "wild");
  assert.equal(columbia("Archoplites interruptus", 1, { family: "Centrarchidae" }), "doubtful");
  assert.equal(at("Archoplites interruptus", 26, "774470", "7060587960", { family: "Centrarchidae" }).standing, "wild"); // its own rivers
  assert.equal(at("Thymallus arcticus", 461, "812", "8030005510").standing, "wild");
  assert.equal(at("Barbus barbus", 271, "233014", "2060049660").standing, "introduced"); // the Severn
  assert.equal(at("Barbus barbus", 271, "233038", "2060053790").standing, "wild"); // the Thames
  assert.equal(at("Piaractus mesopotamicus", 3177, "642", "6030016970").standing, "wild");
  assert.equal(at("Characodon audax", 1, "413011", "4060041320", { family: "Goodeidae" }).standing, "doubtful");
  assert.match(at("Noturus gyrinus", 1, "782", "7030014930", { family: "Ictaluridae" }).why, /single record/);
  // publishers that report only stocked fish do not make a native an introduction
  const stocked = { family: "Centrarchidae", est: { introduced: 1848, native: 2 } };
  assert.equal(at("Lepomis macrochirus", 2081, "742878", "7060420200", stocked).standing, "wild"); // the St. Croix
  assert.equal(at("Lepomis macrochirus", 2081, "742", "7030047060", stocked).standing, "wild"); // the whole Mississippi
  assert.equal(at("Lepomis macrochirus", 2081, "742949", "7060513230", stocked).standing, "introduced"); // the Platte's headwaters
  assert.equal(at("Oncorhynchus tshawytscha", 806, "725554", "7060453370").standing, "introduced"); // Lake Ontario
  assert.equal(at("Chrosomus eos", 66, "822949", "8060341320").standing, "wild");
  assert.equal(at("Osmerus mordax", 6198, "725997", "7060346350").standing, "introduced"); // Lake Superior
  assert.equal(at("Faxonius rusticus", 50, "742673", "7060612840").standing, "wild"); // the Ohio, its home
});

test("a few records far from all others: an uncertain record, unless a source has the species there", () => {
  const far = (countries: string[]) => standingOf({ scientificName: "Strayus farawayi", taxonKey: "F1", count: 1, far: 1 } as any, "7060453930", countries, [], "", "725833");
  assert.equal(far(["US"]).standing, "doubtful");
  const said = { world: "", elsewhere: false, river: "", part: false, usgs: "", listed: "", lands: "native", landNames: ["US"] } as any;
  const known = standingOf({ scientificName: "Strayus farawayi", taxonKey: "F1", count: 1, far: 1 } as any, "7060453930", ["US"], [], "", "725833", false, said);
  assert.deepEqual([known.standing, labelId(known), /far from the others/.test(known.why)], ["wild", "presumed", true]); // may be the last of a native: the sturgeon of the Rhône
  const s = { standing: "wild", iucn: "CR", why: far(["MX"]).why } as any;
  assert.equal(atRisk(s), false);
  assert.equal(atRisk({ ...s, why: "" }), true);
});

test("lakes are found by name, as their shores; a town of the same name is not taken for one", () => {
  const read = (f: string) => JSON.parse(readFileSync(new URL(`../src/frontend/data/${f}`, import.meta.url), "utf-8"));
  const lakes = read("lakes.json");
  assert.equal(lakeHits("Lake Victoria", lakes).hits.length, 4);
  assert.equal(lakeHits("lac léman", lakes).hits[0].id, "2060536370");
  assert.equal(lakeHits("Lake America", lakes).hits[0].label, "Lake Ontario at Toronto");
  assert.equal(lakeHits("Victoria", lakes).asked, false);
  assert.deepEqual(lakeHits("Lake Nowhere", lakes).hits, []);
  assert.deepEqual(lakeHits("Lake Victoria", null).hits, []);
  assert.deepEqual(lakesAt(lakes, "2060536370").map((l) => l.name), ["Lake Geneva"]);
});

test("a whole river has one page: first in search, from a file that is as new as the maps", () => {
  const read = (f: string) => JSON.parse(readFileSync(new URL(`../src/frontend/data/${f}`, import.meta.url), "utf-8"));
  const rivers = read("whole-rivers.json");
  for (const q of ["Ohio", "Rhine", "Fraser River", "Sacramento"]) assert.match(askHits(null, q, (c) => c, null, rivers)[0].label, /: the whole river$/, q);
  assert.equal(riverHits("Fraser", rivers).length, 1, "not its upper half again");
  assert.equal(pageOfHit(riverHits("Ohio", rivers)[0]), "/river?basin=7060612640&whole=1");
  const release = new Map(read("basin-maps.json").maps.map((m: any) => [m[0], m[1]]));
  for (const r of rivers.rivers.filter((x: any) => x[3])) {
    const doc = read(`whole-river-${r[1]}.json`);
    assert.equal(doc.basins.length, r[2]);
    for (const l of doc.lists) assert.equal(l.version, release.get(l.id), `${r[0]}: ${l.id} is old: run data-pipeline/whole_rivers.py`);
  }
});

test("published lists settle what is native; a disagreement is said", () => {
  const doc = { schema: "basinmap-nativity/1", rivers: ["Great", "Small"], at: { "71": 0, "712": 1 }, wide: { "711": 0 }, big: [0], us: [711100, 711200, 712000],
    species: { "Aus bus": ["0", "1"], "Cus dus": ["0-1", "", "", "1", "2"], "Eus fus": ["0", "", "", "-"], "Lepomis gulosus": ["1"], "Gus hus": ["1", "", "", "", "", "Ius hus"], "Oreochromis niloticus": ["", "", "", "", "", "", "x"], "Umbra limi": ["", "1", "", "2"] } };
  const at = (name: string, codes: string[]) => saidOf(doc, name, codes);
  assert.deepEqual([at("Aus bus", ["711100"])!.world, at("Aus bus", ["712000"])!.world, at("Aus bus", ["71110099"])!.world, at("Aus bus", ["711"])!.world], ["native", "introduced", "native", "native"]);
  assert.equal(at("Aus bus", ["711100", "712000"]), null, "two rivers together");
  assert.equal(at("Aus bus", ["711100"])!.part, true);
  assert.deepEqual([at("Cus dus", ["711100"])!.usgs, at("Cus dus", ["711200"])!.usgs, at("Cus dus", ["712000"])!.usgs], ["outside", "native", "introduced"]);
  assert.equal(at("Nemo", ["711100"]), null);
  const st = (name: string, code: string, more: any = {}, griis: string[] = []) => standingOf({ scientificName: name, taxonKey: "x", count: 50, ...more }, `70600${code}0`.slice(0, 10), ["US"], griis, "", code, false, at(name, [code]));
  assert.match(st("Aus bus", "712000").checked, /Tedesco/);
  assert.equal(st("Aus bus", "712000").standing, "introduced");
  assert.equal(st("Aus bus", "711100", {}, ["US"]).standing, "wild", "native by the list, though the country lists it as introduced somewhere");
  assert.equal(st("Cus dus", "712000").standing, "introduced", "USGS, by watershed, before the world list");
  assert.match(st("Gus hus", "712000").checked, /there as Ius hus/);
  assert.equal(st("Nemo", "712000").checked, "");
  assert.match(st("Oreochromis niloticus", "712000").checked, /native only to other parts/);
  assert.equal(st("Micropterus dolomieu", "731801").checked.includes("Geological Survey"), true, "our own line, with its source");
  // the real files: brook trout in the Potomac, common carp in the Rhine and the Mississippi, all with a source
  const strays = JSON.parse(readFileSync(new URL("../src/frontend/data/nativity-2.json", import.meta.url), "utf-8"));
  const cettii = saidOf(strays, "Salmo cettii", ["232610"]); // the Rhine: a trout of Sicily, two records
  assert.equal(cettii!.few, true);
  const trout = { scientificName: "Salmo cettii", taxonKey: "x", family: "Salmonidae", count: 1, map: "trout" } as any;
  assert.equal(standingOf(trout, "2060023010", [], [], "", "232610", false, cettii).standing, "doubtful");
  assert.equal(standingOf(trout, "2060023010", [], [], "", "232610", false, null).standing, "wild");
  assert.ok(!saidOf(strays, "Barbus barbus", ["232610"])!.few);
  assert.equal(standingOf({ ...trout, scientificName: "Salmo trutta × Salvelinus fontinalis" }, "2060023010", [], []).standing, "doubtful");
  const real = JSON.parse(readFileSync(new URL("../src/frontend/data/nativity-7.json", import.meta.url), "utf-8"));
  assert.equal(saidOf(real, "Cyprinus carpio", ["742610"])!.world, "introduced");
  assert.equal(saidOf(real, "Salvelinus fontinalis", ["731801"])!.world, "native");
  assert.equal(saidOf(real, "Ictalurus furcatus", ["731801"])!.usgs, "introduced");
});

test("a doubtful species is found by its name, and otherwise only under Doubtful", () => {
  const s = { name: "Lepisosteus platyrhincus", common: "Florida gar", family: "Lepisosteidae", group: "ancient", standing: "doubtful", joined: [] } as any;
  assert.equal(filterLife([s], { group: "", standing: "", query: "" }).length, 0);
  assert.equal(filterLife([s], { group: "", standing: "", query: "platyrhincus" }).length, 1);
  assert.equal(filterLife([s], { group: "", standing: "wild", query: "platyrhincus" }).length, 0);
});

test("river stories: titled, sourced, short, the nearest first", () => {
  for (const n of RIVER_NOTES) {
    assert.ok(n.head && n.source && /^https:\/\//.test(n.url), n.name);
    assert.ok(n.text.length <= 560 || n.name === "Alosa sapidissima", `${n.name}: ${n.text.length}`);
  }
  assert.deepEqual(storiesHere("622875").map((n) => n.name), ["Paracheirodon axelrodi", "Brachyplatystoma rousseauxii"]);
  assert.deepEqual(storiesHere("742624").map((n) => n.name), ["Percina tanasi", "Hypophthalmichthys molitrix"]);
  assert.deepEqual(storiesHere(""), []);
});

test("a genus moved in 2024 is counted as one fish; Hong Kong's released fishes are introduced", () => {
  const rule = RENAMES.find((r) => r.from === "Ambassis agrammus")!;
  assert.ok(rule.where("5060000010", 142, -12) && !rule.where("4060000010", 100, 10));
  const s = standingOf({ scientificName: "Gyrinocheilus aymonieri", taxonKey: "x", count: 7 }, "4060703100", ["HK"], [], "", "436300");
  assert.equal(s.standing, "introduced");
  assert.equal(standingOf({ scientificName: "Neoceratodus forsteri", taxonKey: "x", count: 1 }, "5060000010", ["NZ"], [], "", "571093").standing, "doubtful");
});

test("a few records of a fish from another part of the world, unlisted here: doubtful, not introduced", () => {
  const perch = (count: number, est = {}) => ({ scientificName: "Perca fluviatilis", taxonKey: "6V3PB", count, est, map: "percidae" }) as any;
  assert.equal(standingOf(perch(1), "7060000010", ["US"], [], "7!").standing, "doubtful");
  assert.equal(standingOf(perch(9), "7060000010", ["US"], [], "7!").standing, "introduced");
  assert.equal(standingOf(perch(2, { introduced: 1 }), "7060000010", ["US"], [], "7!").standing, "introduced");
  assert.equal(standingOf(perch(2), "7060000010", ["US"], ["US"], "7!").standing, "introduced", "the country lists it");
});

test("threatened species: the wild ones and the rest, however the list was read (2026-12-25)", () => {
  const life = mergeLife(lists, lite, POTOMAC, -77, 38.9);
  const rows = life.species.map((s) => ({ key: s.key, iucn: s.iucn }));
  const t = threatSplit(rows, life.species);
  assert.equal(t.wild, 1);
  assert.equal(t.wild + t.other, rows.filter((r) => ["CR", "EN", "VU"].includes(r.iucn)).length);
  assert.deepEqual(threatSplit([{ key: "a", iucn: "EN" }, { key: "b", iucn: "LC" }], null), { wild: 1, other: 0 });
  assert.equal(threatText({ wild: 150, other: 8 }), "150 native · 8 introduced or uncertain");
});

test("mussels, crayfishes and countries: more published lists", () => {
  const read = (f: string) => JSON.parse(readFileSync(new URL(`../src/frontend/data/${f}.json`, import.meta.url), "utf-8"));
  const us = { ...read("nativity-7"), other: read("nativity-other-7"), countries: read("nativity-countries-7") };
  const eu = { ...read("nativity-2"), other: read("nativity-other-2"), countries: read("nativity-countries-2") };
  const at = (doc: any, name: string, family: string, code: string, lands: string[], count = 50, extra: any = {}) =>
    standingOf({ scientificName: name, taxonKey: "x", family, count, ...extra } as any, `${code[0]}060000000`, lands, [], "", code, false, saidOf(doc, name, [code], lands));
  const names = new Map(read("basin-names-world").basins.map((b: any) => [String(b[0]), String(b[1])]));
  const ohio = names.get("7060612640") as string, rhine = names.get("2060023010") as string;
  const mussel = at(us, "Amblema plicata", "Unionidae", ohio, ["US"]);
  assert.equal(mussel.standing, "wild");
  assert.match(mussel.checked, /^Hopper/);
  assert.equal(at(us, "Elliptio hopetonensis", "Unionidae", "742871", ["US"], 1).standing, "doubtful"); // a mussel of Georgia
  assert.match(at(eu, "Unio pictorum", "Unionidae", rhine, ["DE"]).checked, /West Palearctic/);
  // by country only: weaker, and only where all countries here agree
  const carp = saidOf(eu, "Cyprinus carpio", ["233999"], ["GB"]);
  assert.equal(carp!.lands, "introduced");
  assert.equal(saidOf(eu, "Perca fluviatilis", ["233999"], ["FR", "ES"])?.lands || "", "");
  const perch = at(eu, "Perca fluviatilis", "Percidae", "233999", ["GB"]);
  assert.deepEqual([perch.standing, perch.checked], ["wild", "FishBase 2025, by country"]);
  // our own checked or local word stands against a country's
  const own = { standing: "wild", why: "ours", by: "local", checked: "" } as any;
  assert.equal(settle(own, { ...carp!, world: "", usgs: "" }).standing, "wild");
  const rows = [{ standing: "wild", checked: "FishBase 2025, by country" }, { standing: "wild", checked: "Tedesco and others 2017" }, { standing: "wild", checked: "" }] as any;
  assert.deepEqual(checkedOf(rows), [1, 3, 1]);
  // a whole river: introduced to a few of its watersheds says nothing of the rest (the rusty crayfish is native to the Ohio)
  const all = us.other.at.map(String).filter((c: string) => c.startsWith("74"));
  const rusty = standingOf({ scientificName: "Faxonius rusticus", taxonKey: "x", family: "Cambaridae", count: 1274 } as any, "7060612640", ["US"], [], "", "74", false, saidOf(us, "Faxonius rusticus", all, ["US"]));
  assert.equal(rusty.standing, "wild");
  assert.match(rusty.why, /parts of this river/);
  // a few records of a fish that is native only to another part of the world
  assert.equal(at(eu, "Amphilophus amarillo", "Cichlidae", "233999", ["ES"], 1).standing, "doubtful");
  // same epithet, another family: Coregonus nobilis of Lake Lucerne is not the bighead carp, Aristichthys nobilis
  assert.notEqual(at(eu, "Coregonus nobilis", "Salmonidae", rhine, ["CH"]).standing, "introduced");
  assert.equal(at(eu, "Sinanodonta lauta", "Unionidae", "283999", ["RU"], 118).standing, "introduced");
  assert.equal(at(us, "Ophichthys cuchia", "Synbranchidae", "749999", ["US"], 30).standing, "introduced"); // of southern Asia
  // native ranges that USGS describes in words, and the countries of a study of poison frogs
  const allegheny = at(us, "Faxonius obscurus", "Cambaridae", names.get("7060612640") as string, ["US"]);
  assert.equal(allegheny.standing, "wild");
  assert.match(at(us, "Faxonius virilis", "Cambaridae", "782500", ["US"]).checked, /^USGS/);
  assert.equal(at(eu, "Salvelinus malma", "Salmonidae", "226999", ["DE"], 27).standing, "doubtful"); // a North Pacific char in the Danube
  assert.deepEqual(["Aulopyge huegelii", "Telestes karsticus", "Squalius tenellus", "Salmo taleri"].map((n) => at(eu, n, "Leuciscidae", "227406", ["BA"], 9).standing), ["introduced", "wild", "maybe", "doubtful"]);
  const south = { ...read("nativity-6"), countries: read("nativity-countries-6") };
  const frog = at(south, "Ranitomeya reticulata", "Dendrobatidae", "622999", ["PE"]);
  assert.deepEqual([frog.standing, frog.checked], ["wild", "Santos and others 2009, by country"]);
  assert.equal(at(south, "Ranitomeya reticulata", "Dendrobatidae", "622999", ["BR"]).checked, ""); // not collected there: says nothing
  assert.equal(at(eu, "Sardina pilchardus", "Alosidae", "232999", ["PT"]).standing, "sea");
});

test("native by a source and native by default are told apart (2026-12-26)", () => {
  const is = (standing: string, checked = "", why = "") => ({ standing, checked, why }) as any;
  assert.equal(labelName(is("wild", "Tedesco and others 2017")), "Documented native");
  assert.equal(labelName(is("wild")), "Presumed native");
  assert.equal(labelName(is("wild", "FishBase 2025, by country")), "Presumed native", "native to the country is not native to the river");
  assert.equal(labelName(is("introduced", "Tedesco and others 2017")), "Documented introduced");
  assert.equal(labelName(is("introduced", "", "12 of its 30 records here say it was introduced.")), "Documented introduced");
  assert.equal(labelName(is("introduced", "", "Native to another part of the world.")), "Presumed introduced");
  assert.deepEqual([labelName(is("maybe")), labelName(is("doubtful"))], ["Possibly introduced", "Uncertain record"]);
  const rows = [is("wild", "Tedesco and others 2017"), is("wild"), is("maybe")];
  const c = countLabels(rows);
  assert.deepEqual([c.wild, c.native, c.presumed, c.maybe], [2, 1, 1, 1]);
  assert.deepEqual([rows.filter((s) => isLabel(s, "wild")).length, rows.filter((s) => isLabel(s, "native")).length], [2, 1], "older links filter by wild: both kinds");
});

test("far from every river that has it native: few records are uncertain, many possibly introduced (2026-12-26)", () => {
  const far = JSON.parse(readFileSync(new URL("../src/frontend/data/nativity-far-1.json", import.meta.url), "utf8"));
  const pfaf = String(far.species["Oreochromis niloticus"]).split(" ").find((x) => x[0] === "+")!.slice(1);
  const at = (doc: any) => standingOf({ scientificName: "Oreochromis niloticus", taxonKey: "x", family: "Cichlidae", count: 37 }, "1990600002", ["RE"], [], "", pfaf, false, saidOf({ far: doc }, "Oreochromis niloticus", [pfaf]));
  assert.equal(at(far).standing, "maybe");
  assert.equal(at({ ...far, species: { "Oreochromis niloticus": pfaf } }).standing, "doubtful");
  assert.equal(labelName({ standing: "introduced", why: "Native to another part of the world.", checked: "Tedesco and others 2017, which lists it as native only to other parts of the world" }), "Presumed introduced");
});

test("2026-12-26: a fish moved within its own country is native on its own coast", () => {
  const at = (name: string, pfaf: string, c: string) => standingOf({ scientificName: name, taxonKey: "X", count: 9 } as any, "2060000000", [c], [c], "", pfaf);
  assert.equal(at("Platichthys flesus", "261410", "RU").standing, "wild");
  assert.equal(at("Planiliza haematocheilus", "423060", "RU").standing, "wild");
  assert.equal(at("Planiliza haematocheilus", "223100", "RU").standing, "introduced");
  assert.equal(at("Syngnathus abaster", "283130", "RU").standing, "maybe", "the Volga: not its own");
  assert.equal(at("Fundulus grandis", "751930", "US").standing, "wild");
});

test("2027-01-01: a group's text first says what is true of it in this river", () => {
  assert.equal(groupAbout("croc", []), GROUP_ABOUT.croc);
  assert.equal(groupAbout("croc", [{ standing: "wild" }, { standing: "introduced" }]), GROUP_ABOUT.croc);
  assert.match(groupAbout("crayfish", [{ standing: "introduced" }, { standing: "introduced" }]), /^Not native here: people brought all of those/);
  assert.match(groupAbout("croc", [{ standing: "doubtful" }]), /^No sign that they live here: the record is uncertain/);
});

test("2027-01-01: a handful of crocodilians far from home are pets let go, the Rhine's American alligator among them", () => {
  const at = (count: number, name = "Alligator mississippiensis") => standingOf({ taxonKey: "X", scientificName: name, family: "Alligatoridae", map: "crocodilians", count, firstYear: 2016, lastYear: 2017, est: { introduced: count } } as any, "2060023010", ["DE"], ["DE"], "", "232");
  assert.equal(at(2).standing, "doubtful");
  assert.equal(at(50).standing, "introduced");
});
