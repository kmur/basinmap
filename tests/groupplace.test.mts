import { test } from "node:test";
import assert from "node:assert/strict";
import { arrange } from "../src/frontend/globalsearch.ts";
import { buildTaxonEntries, searchTaxa } from "../src/frontend/explore.ts";
import { GROUP_WORDS, REGIONS, countIn, countriesNamed, findFiltered, groupsNamed, mayBeFiltered, placesReader, regionCodes, regionNamed, riverAndWhere, splitQuery, statesNamed, type Sources } from "../src/frontend/groupplace.ts";
import { MAX_COUNTRIES, parseCountryCodes } from "../src/frontend/countrymulti.ts";
import { parseView } from "../src/frontend/viewstate.ts";
import { countryName } from "../src/frontend/report.ts";

const country = (c: string) => countryName(c, "en");
const datasets = [
  { id: "default", title: "Killifish (Cyprinodontiformes): worldwide", theme: "Fishes" },
  { id: "cichlidae", title: "Cichlids (Cichlidae)", theme: "Fishes" },
  { id: "cichlidae-base", title: "Cichlids (shared base test)", theme: "" },
  { id: "characiformes", title: "Characins (Characiformes)", theme: "Fishes" },
  { id: "invasive-watch", title: "Invasive freshwater fishes: watch list", theme: "Invasive species" },
];
const index = (rows: any[]) => buildTaxonEntries({ vernacular_order: "ranked", species: rows }, null);
const her = { key: "H1", name: "Herichthys cyanoguttatus", genus: "Herichthys", family: "Cichlidae", vernacular: ["Texas cichlid"], occurrence_count: 9 };
const til = { key: "O1", name: "Oreochromis niloticus", genus: "Oreochromis", family: "Cichlidae", vernacular: ["Nile tilapia"], occurrence_count: 8 };
const ast = { key: "A1", name: "Astyanax mexicanus", genus: "Astyanax", family: "Acestrorhamphidae", vernacular: ["Mexican tetra"], occurrence_count: 7 };
const indexes = [{ id: "invasive-watch", title: "", entries: index([til]) }, { id: "cichlidae", title: "", entries: index([her, til]) },
  { id: "cichlidae-base", title: "", entries: index([her, til]) }, { id: "characiformes", title: "", entries: index([ast]) }];
const cichlids = { countries: [
  { code: "MX", continent: "NA", occurrence_count: 12, species: [{ key: "H1", count: 7 }, { key: "O1", count: 3 }] },
  { code: "UG", continent: "AF", occurrence_count: 5, species: [{ key: "O1", count: 5 }] },
  { code: "TZ", continent: "AF", occurrence_count: 2, species: [{ key: "O1", count: 2 }] },
  { code: "KE", continent: "AF", occurrence_count: 1, species: [{ key: "O1", count: 1 }] },
] };
const states = { states: [{ code: "US-TX", name: "Texas", country: "US", occurrence_count: 4, species: [["H1", 4]] }, { code: "UY-RN", name: "Río Negro", country: "UY", occurrence_count: 1, species: [["H1", 1]] }],
  species: { H1: ["Herichthys cyanoguttatus", "Cichlidae"] } };
const read: string[] = [];
const src: Sources = { datasets, indexes, country, search: searchTaxa,
  places: placesReader(async (id) => (id === "cichlidae" ? { layers: { countries: { path: "/c" }, states: { path: "/s" } } } : id === "characiformes" ? { layers: { countries: { path: "/t" } } } : null),
    async (path) => { read.push(path); return path === "/c" ? cichlids : path === "/s" ? states : { countries: [{ code: "MX", occurrence_count: 7, species: [{ key: "A1", count: 7 }] }] }; }) };
const ask = async (q: string) => (await findFiltered(q, src))?.items.map((i) => [i.label, i.detail, i.act.url]) ?? null;

test("a line is read as a group and a place", () => {
  assert.deepEqual(splitQuery("cichlids in Mexico"), [{ group: "cichlids", place: "mexico", said: true }]);
  assert.deepEqual(splitQuery("Show me all the cichlids found in the United Kingdom")[0], { group: "cichlids", place: "united kingdom", said: true });
  assert.deepEqual(splitQuery("where do cichlids live in Mexico")[0], { group: "cichlids", place: "mexico", said: true });
  assert.deepEqual(splitQuery("cichlids"), []);
  assert.deepEqual(splitQuery("cichlids in"), []);
  assert.equal(mayBeFiltered("Salmo trutta", country), null);
  assert.equal(mayBeFiltered("Nile perch", country), null);
  assert.equal(mayBeFiltered("mexican cichlids", country)?.said, false);
});

test("places: names, other names, regions, US states", () => {
  const code = (t: string) => countriesNamed(t, country, true).map((n) => n.code || n.region!.name);
  assert.deepEqual(code("Mexico"), ["MX"]);
  assert.deepEqual(code("the USA"), ["US"]);
  assert.deepEqual(code("Ivory Coast"), ["CI"]);
  assert.deepEqual(code("Congo").sort(), ["CD", "CG"]);
  assert.deepEqual(code("african"), ["Africa"]);
  assert.deepEqual(code("mex"), [], "only in full");
  assert.deepEqual(countriesNamed("mex", country, false).map((n) => n.code), ["MX"]);
  const doc = { countries: [...cichlids.countries, { code: "US-TX", kind: "state", name: "Texas", country: "US" }] };
  assert.deepEqual(statesNamed("tx", doc).map((s) => s.code), ["US-TX"]);
  assert.deepEqual(statesNamed("tex", doc).map((s) => s.code), ["US-TX"]);
  const africa = regionCodes(REGIONS[0], doc);
  assert.deepEqual(africa, ["UG", "TZ", "KE"]);
  assert.equal(regionNamed(["KE", "UG", "TZ"], doc), "Africa");
  assert.equal(regionNamed(["KE", "UG"], doc), "");
  assert.ok(MAX_COUNTRIES >= 58, "a link holds every country of Africa");
  assert.equal(parseCountryCodes(REGIONS.map((r) => (r.codes || "").replace(/ /g, ",")).join(",")).length, MAX_COUNTRIES);
});

test("groups: everyday words, the map's own name, then names of fishes", () => {
  const g = (t: string) => groupsNamed(t, src).map((x) => [x.dataset, x.label]);
  assert.deepEqual(g("cichlid"), [["cichlidae", "Cichlids"]], "the copy kept for building is not offered");
  assert.deepEqual(g("Cichlidae"), [["cichlidae", "Cichlids"]]);
  assert.deepEqual(g("killifishes"), [["default", "Killifish"]]);
  assert.deepEqual(g("tetras"), [["characiformes", "Tetras and relatives"]]);
  assert.deepEqual(g("Herichthys"), [["cichlidae", "Herichthys"]]);
  assert.deepEqual(g("Nile tilapia"), [["cichlidae", "Nile tilapia"]], "the fish's own map, not the watch list");
  assert.deepEqual(g("turtles"), []);
  for (const [words, map, label, taxa] of GROUP_WORDS) {
    assert.ok(words && map && label, words);
    const list = taxa.split(",").filter(Boolean);
    assert.ok(list.length <= 6 && list.every((t) => /^(family|genus):[A-Z][a-z]+$/.test(t)), `${words}: a link takes six groups`);
  }
});

test("cichlids in Mexico: the map, counted, as a link", async () => {
  assert.deepEqual(await ask("cichlids in Mexico"), [["Cichlids in Mexico", "2 species, 12 records", "/?dataset=cichlidae&pl=MX"]]);
  assert.deepEqual(await ask("mexican cichlids"), await ask("Cichlids in Mex"));
  assert.deepEqual(await ask("Herichthys in Mexico"), [["Herichthys in Mexico", "1 species, 7 records · on the map Cichlids", "/?dataset=cichlidae&taxon=genus:Herichthys&pl=MX"]]);
  assert.deepEqual(await ask("cichlids in Africa"), [["Cichlids in Africa", "1 species, 8 records", "/?dataset=cichlidae&pl=UG,TZ,KE"]]);
  assert.deepEqual(await ask("cichlids in Texas"), [["Cichlids in Texas, United States", "1 species, 4 records", "/?dataset=cichlidae&pl=US-TX"]]);
  assert.match((await ask("native cichlids in Mexico"))![0][1], /native and introduced together/);
  const tetras = (await ask("tetras in Mexico"))![0][2];
  const v = parseView(tetras.slice(1), "2026-12-25");
  assert.deepEqual([v.dataset, v.groupLabel, v.moreTaxa?.length, v.place], ["characiformes", "Tetras and relatives", 3, ["MX"]]);
  assert.equal(read.filter((p) => p === "/c").length, 1, "each file is read once");
});

test("every fish of a place: its page", async () => {
  const urls = async (q: string, more: any = {}) => (await findFiltered(q, { ...src, ...more }))!.items.map((i) => i.act.url);
  assert.deepEqual(await urls("fish in Mexico"), ["/place?in=MX"]);
  assert.deepEqual(await urls("fish in mex"), ["/place?in=MX"]);
  assert.deepEqual(await urls("fishes of West Africa"), ["/place?in=west-africa"]);
  assert.deepEqual(await urls("fish in California"), ["/place?in=US-CA"]);
  // a river, with or without "of", and with the state that says which
  const rivers = async (place: string, dataset: string) => (dataset || !/^santa ana( river)?$/.test(place) ? [] : [
    { id: "2", label: "Santa Ana", detail: "River basin: Lempa · El Salvador", url: "/river?basin=2" }, { id: "1", label: "Santa Ana", detail: "Santa Ana · CA", url: "/river?basin=1" }]);
  for (const q of ["fishes of santa ana river (CA)", "fishes of the Santa Ana River, California"]) assert.deepEqual(await urls(q, { rivers }), ["/river?basin=1"], q);
  assert.deepEqual(await urls("santa ana river fishes", { rivers }), ["/river?basin=2", "/river?basin=1"]);
});

test("the state or country behind a river", () => {
  assert.deepEqual(riverAndWhere("santa ana river ca", src.country), { river: "santa ana river", where: ["CA", "California"], code: "US-CA" });
  assert.equal(riverAndWhere("rio negro brazil", src.country)!.river, "rio negro");
  assert.equal(riverAndWhere("santa ana river", src.country), null);
});

test("nothing there is said, and never offered as a map", async () => {
  assert.deepEqual([(await findFiltered("cichlids in Iceland", src))!.items.length, (await findFiltered("cichlids in Iceland", src))!.note], [0, "No records of cichlids in Iceland."]);
  assert.match((await findFiltered("turtles in Mexico", src))!.note, /No group of fishes called “turtles”/);
  assert.match((await findFiltered("cichlids in Atlantis", src))!.note, /called “atlantis”/);
  assert.equal(await findFiltered("Salmo trutta", src), null);
});

test("a river that shares its name with a state: both", async () => {
  const rivers = async () => [{ id: "6060218070", label: "Rio Negro at Manaus", detail: "Brazil" }];
  const got = (await findFiltered("cichlids in Rio Negro", { ...src, rivers }))!.items;
  assert.deepEqual(got.map((i) => i.label), ["Cichlids in Río Negro, Uruguay", "Cichlids: Rio Negro at Manaus"]);
  assert.equal(got[1].act.url, "/?dataset=cichlidae&river=6060218070");
});

test("the counts", () => {
  assert.deepEqual(countIn(cichlids, ["MX", "UG"], new Set(["O1"])), { species: 1, records: 8 });
  assert.equal(countIn(null, ["MX"], null), null);
});

test("order: a species of that very name before the map", () => {
  const sp: any = { group: "species", label: "Astyanax mexicanus", detail: "", act: {} }, map: any = { group: "filtered", label: "Tetras in Mexico", detail: "", act: {} };
  assert.deepEqual(arrange([sp, map]).map((g) => g.items[0].label), ["Tetras in Mexico", "Astyanax mexicanus"]);
  assert.deepEqual(arrange([sp, { ...map, after: true }]).map((g) => g.items[0].label), ["Astyanax mexicanus", "Tetras in Mexico"]);
});
