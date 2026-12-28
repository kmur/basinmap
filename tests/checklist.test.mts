import { test } from "node:test";
import assert from "node:assert/strict";
import { fallbackIndex, findMentions, foundTable, generaOf, mapGroups, namesIndex, openNames, outsideNames, passedOver, resolveMentions, withOtherFish } from "../src/frontend/checklist.ts";

// species-names.json and species-maps.json, small
const names = namesIndex({ schema: "basinmap-species-names/1", names: {
  "aphyosemion ogoense": ["AOG"], "roloffia ogoensis": ["AOG"], "aphyosemion australe": ["AAU"],
  "nothobranchius rachovii": ["NRA"], "coptodon zillii": ["TIL"], "tilapia zillii": ["TIL"],
  "fundulopanchax gardneri": ["FGA"], "fundulopanchax gardneri nigerianus": ["FGN"],
  "haplochromis nubilus": ["HNU", "HNX"], "betta splendens": ["BSP"] } })!;
const maps = { schema: "basinmap-species-maps/1",
  maps: [{ id: "cichlidae", title: "Cichlids" }, { id: "default", title: "Killifish" }, { id: "gouramis-snakeheads", title: "Gouramis" }],
  species: { AOG: ["Aphyosemion ogoense", [[1, 120, 9]]], AAU: ["Aphyosemion australe", [[1, 300, 20]]],
    NRA: ["Nothobranchius rachovii", [[1, 40, 3]], { iucn: "EN", sensitive: 1 }], TIL: ["Coptodon zillii", [[0, 900, 80]]],
    FGA: ["Fundulopanchax gardneri", [[1, 500, 30]]], FGN: ["Fundulopanchax gardneri nigerianus", [[1, 50, 4]]],
    HNU: ["Haplochromis nubilus", [[0, 10, 2]]], HNX: ["Astatotilapia nubila", [[0, 30, 5]]], BSP: ["Betta splendens", [[2, 30, 1]]] } };
const live = ["cichlidae", "default", "gouramis-snakeheads"];

const TEXT = `Table 2. Species collected in the Ogooué basin (1978), after Testwriter et al.
1. Roloffia ogoensis Radda, 1971 – Ivindo River, 3 specimens
2. A. australe (Rachow, 1921) and Aphyosemion cf. australe from Lambaréné
3. Fundulopanchax gardneri nigerianus (Clausen) ; F. gardneri
4. Tilapia zillii, Haplochromis nubilus; Nothobranchius rachovi (misspelled)
In the Ivindo the species were rare. Aphyo-
semion ogoense again. Genus sp. not counted, Betta sp. neither. Betta splendens was in a market.`;

test("names are found in pasted text, abbreviated genera expanded and hyphenated line ends joined", () => {
  const m = findMentions(TEXT, names);
  const byName = new Map(m.map((x) => [x.name, x]));
  assert.deepEqual(m.map((x) => x.name), ["roloffia ogoensis", "aphyosemion australe", "fundulopanchax gardneri nigerianus",
    "fundulopanchax gardneri", "tilapia zillii", "haplochromis nubilus", "nothobranchius rachovi", "aphyosemion ogoense", "betta splendens"]);
  assert.equal(byName.get("aphyosemion australe")!.count, 2, "A. australe and Aphyosemion cf. australe");
  assert.equal(byName.get("aphyosemion australe")!.written, "A. australe");
  assert.equal(byName.get("fundulopanchax gardneri")!.written, "F. gardneri");
  assert.ok(!m.some((x) => /^(table|species|in|genus) /.test(x.name)), "ordinary words are not names");
});

test("each name resolves to accepted names and maps; synonyms, names of two species and misspellings are shown as such", () => {
  const found = resolveMentions(findMentions(TEXT, names), names, maps, live);
  const f = new Map(found.map((x) => [x.name, x]));
  assert.equal(f.get("roloffia ogoensis")!.status, "synonym");
  assert.deepEqual(f.get("roloffia ogoensis")!.accepted, ["Aphyosemion ogoense"]);
  assert.deepEqual(f.get("roloffia ogoensis")!.maps, [{ id: "default", title: "Killifish", records: 120, basins: 9 }]);
  assert.equal(f.get("aphyosemion ogoense")!.status, "accepted");
  assert.equal(f.get("tilapia zillii")!.accepted[0], "Coptodon zillii");
  assert.equal(f.get("haplochromis nubilus")!.status, "several");
  assert.deepEqual(f.get("haplochromis nubilus")!.accepted, ["Haplochromis nubilus", "Astatotilapia nubila"]);
  assert.deepEqual(f.get("haplochromis nubilus")!.maps, [], "no map chosen for a name of two species");
  const mis = f.get("nothobranchius rachovi")!;
  assert.equal(mis.status, "spelling");
  assert.equal(mis.suggestion, "nothobranchius rachovii");
  assert.deepEqual(mis.maps, [], "a suggestion is not applied");
  assert.deepEqual(f.get("fundulopanchax gardneri nigerianus")!.keys, ["FGN"], "subspecies kept when it is a known name");
  assert.deepEqual(f.get("betta splendens")!.maps.map((h) => h.id), ["gouramis-snakeheads"]);
  // per map: accepted and synonym names only, each species once
  const groups = mapGroups(found);
  assert.deepEqual(groups.map((g) => [g.id, g.keys.length]), [["default", 4], ["cichlidae", 1], ["gouramis-snakeheads", 1]]);
  assert.deepEqual(groups[0].keys.sort(), ["AAU", "AOG", "FGA", "FGN"]);
  const table = foundTable(found).trim().split("\n");
  assert.equal(table.length, found.length + 1);
  assert.match(table.find((r) => r.startsWith("Nothobranchius rachovi"))!, /spelling\? nothobranchius rachovii/);
});

test("a cf. or aff. name is listed but not opened on a map; a map not live is left out", () => {
  const found = resolveMentions(findMentions("Aphyosemion cf. ogoense only. Betta splendens.", names), names, maps, ["default"]);
  assert.equal(found[0].qualifier, "cf.");
  assert.deepEqual(mapGroups(found), [], "cf. kept out of the map links; Betta's map is not live");
});

test("without species-names.json: accepted names from species-maps.json plus the open map's synonyms", () => {
  const idx = fallbackIndex(maps, new Map([["roloffia ogoensis", ["AOG"]]]));
  assert.deepEqual(idx.get("coptodon zillii"), ["TIL"]);
  assert.deepEqual(idx.get("roloffia ogoensis"), ["AOG"]);
  assert.equal(idx.get("tilapia zillii"), undefined);
  assert.equal(namesIndex({ schema: "other" }), null);
});

test("two genera with one initial, a name over two lines, capitals, a misspelled genus, sp.", () => {
  const idx = namesIndex({ schema: "basinmap-species-names/1", names: { "aphyosemion australe": ["AAU"], "ancistrus dolichopterus": ["ADO"], "pterophyllum scalare": ["PSC"], "paracheirodon innesi": ["PIN"], "betta splendens": ["BSP"] } })!;
  const text = "Aphyosemion australe, Ancistrus dolichopterus, A. australe\nParacheirodon innesi and P. scalare\nBetta\nsplendens; PARACHEIRODON INNESI\nPterophylum scalare, Betta sp., Ancistrus sp. aff. dolichopterus. In this lake";
  const m = findMentions(text, idx);
  assert.deepEqual(m.map((x) => [x.name, x.count]), [["aphyosemion australe", 2], ["ancistrus dolichopterus", 1], ["paracheirodon innesi", 2], ["pterophyllum scalare", 1], ["betta splendens", 1], ["pterophylum scalare", 1]]);
  assert.equal(m[4].written, "Betta splendens");
  const bad = resolveMentions([m[5]], idx, maps, live)[0];
  assert.deepEqual([bad.status, bad.suggestion], ["spelling", "pterophyllum scalare"]);
  assert.match(findMentions("PARACHEIRODON INNESI", idx)[0].written, /^PARACHEIRODON INNESI$/, "word for word");
  assert.deepEqual(openNames(text, generaOf(idx)), ["Betta sp.", "Ancistrus sp. aff. dolichopterus"]);
});

test("a paper: page breaks, a genus alone, words that are no species, references, fishes no map covers", () => {
  const idx = namesIndex({ schema: "basinmap-species-names/1", names: { "oxydoras niger": ["ONI"], "poecilia gracilis": ["PGR"], "pseudanos gracilis": ["PSG"], "leporinus friderici": ["LFR"], "tilapia zillii": ["TIL"], "arapaima gigas": ["AGI"], "moenkhausia copei": ["MCO"], "geophagus squamosissimus": ["X"] } })!;
  const text = "\fPoecilia gracilis and Oxy-\n\fSome Journal 53 (2019) 62\ndoras niger. Tilapia species and Tilapia culture; Leporinus gr. friderici. The genus Pseudanos was revised, with P. gracilis.\nPlagioscion squamosissimus and Moenkahusia copei were caught in This genus.\nREFERENC ES\nSomeone (1999) On Arapaima gigas. Tilapia zillii";
  const m = findMentions(text, idx);
  assert.deepEqual(m.map((x) => [x.name, Boolean(x.refs)]), [["poecilia gracilis", false], ["oxydoras niger", false], ["leporinus friderici", false], ["pseudanos gracilis", false], ["moenkahusia copei", false], ["arapaima gigas", true], ["tilapia zillii", true]]);
  assert.equal(m[2].qualifier, "gr.");
  assert.equal(m[1].contexts[0].page, 1);
  assert.deepEqual(outsideNames(text, idx, generaOf(idx)), ["Plagioscion squamosissimus"]);
});

test("older ways of writing: lists after a genus, subgenera, short genus names, capitals", () => {
  const idx = namesIndex({ schema: "basinmap-species-names/1", names: { "aphyosemion australe": ["1"], "aphyosemion bivittatum": ["2"], "aphyosemion cognatum": ["3"], "scriptaphyosemion bertholdi": ["4"], "scriptaphyosemion geryi": ["5"], "epiplatys fasciolatus": ["6"],
    "geophagus altifrons": ["7"], "mastacembelus armatus": ["8"], "mastacembelus mastacembelus": ["9"], "roloffia ogoensis": ["10"] } })!;
  const names = (t: string) => findMentions(t, idx).map((m) => [m.written, m.name]);
  assert.deepEqual(names("Aphyosemion australe (Rachow, 1921), bivittatum und cognatum occur, and others."), [["Aphyosemion australe", "aphyosemion australe"], ["[Aphyosemion] bivittatum", "aphyosemion bivittatum"], ["[Aphyosemion] cognatum", "aphyosemion cognatum"]]);
  assert.deepEqual(names("Aphyosemion: australe, bivittatum").map((x) => x[1]), ["aphyosemion australe", "aphyosemion bivittatum"]);
  assert.deepEqual(names("Aphyosemion (Scr.) bertholdi; Roloffia (=Scriptaphyosemion) geryi; Epiplat.fasciolatus; Geophagus Altifrons. Fig. fasciolatus"), [["Aphyosemion (Scr.) bertholdi", "scriptaphyosemion bertholdi"],
    ["Roloffia (=Scriptaphyosemion) geryi", "scriptaphyosemion geryi"], ["Epiplat.fasciolatus", "epiplatys fasciolatus"], ["Geophagus Altifrons", "geophagus altifrons"]]);
  assert.deepEqual(names("Mastacembelus Mastacembelus aramatus")[0], ["Mastacembelus aramatus", "mastacembelus aramatus"]);
});

test("a fish that no map has is known as a species, with today's name", () => {
  const main = namesIndex({ schema: "basinmap-species-names/1", names: { "tilapia zillii": ["TIL"], "coptodon zillii": ["TIL"] } })!;
  const { idx, other } = withOtherFish(main, { schema: "basinmap-fish-names/1", families: ["Sciaenidae"], species: { PSQ: ["Plagioscion squamosissimus", 0, 0], SOL: ["Solea solea", -1, 4], CLASH: ["Tilapia zillii", 0, 0] }, names: { "sciaena squamosissima": "PSQ" } });
  assert.deepEqual(idx.get("tilapia zillii"), ["TIL"], "the maps' own names win");
  const f = resolveMentions(findMentions("Sciaena squamosissima, Solea solea, Solea border and Tilapia zillii", idx, generaOf(idx), main), idx, maps, live, other);
  assert.deepEqual(f.map((x) => [x.name, x.status, x.accepted[0], x.other?.sea]), [["sciaena squamosissima", "unmapped", "Plagioscion squamosissimus", false], ["solea solea", "unmapped", "Solea solea", true], ["tilapia zillii", "synonym", "Coptodon zillii", undefined]]);
  assert.equal(withOtherFish(main, null).idx, main);
});

test("a subspecies that is now a species of its own is offered, not read as the species it was put under", () => {
  const idx = namesIndex({ schema: "basinmap-species-names/1", names: { "carassius auratus": ["CAU"], "carassius gibelio": ["CGI"], "salmo trutta": ["STR"], "salmo fario": ["STR"] } })!;
  const [a, b] = resolveMentions(findMentions("Carassius auratus gibelio, and Salmo trutta fario", idx), idx, maps, live);
  assert.deepEqual([a.written, a.status, a.suggestion], ["Carassius auratus gibelio", "spelling", "carassius gibelio"]);
  assert.equal(b.name, "salmo trutta", "a synonym of the same species changes nothing");
});

test("lines of a pasted list without a scientific name are named; running text gives none", () => {
  assert.deepEqual(passedOver("Micropterus salmoides\nlargemouth bass\n3. brook trout, Betta splendens", ["Micropterus salmoides", "Betta splendens"]), ["largemouth bass", "brook trout"]);
  assert.deepEqual(passedOver("We caught many fishes in the river during the spring of that year, among them Betta splendens.", ["Betta splendens"]), []);
});
