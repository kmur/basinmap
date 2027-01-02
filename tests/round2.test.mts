// 2027-01-02: what the second round of outside tests found (docs/quality-round-2.md), held by small tests.
import { test } from "node:test";
import assert from "node:assert/strict";
import { otherHits, rankHits, searchOfGroup } from "../src/frontend/crosssearch.ts";
import { buildTaxonEntries, searchTaxa } from "../src/frontend/explore.ts";
import { speciesInMaps } from "../src/frontend/mappicker.ts";
import { areaWords, unitDetail } from "../src/frontend/huc8.ts";
import { doiInText, publishedInHtml, tidyDoi } from "../src/frontend/speciesrefs.ts";
import { boundsOf, closeFrame, focusOf, twoBasins, twoBasinsHtml } from "../src/frontend/simplemap.ts";
import { spotIn, stillFrame, stillSvg } from "../src/frontend/stillmap.ts";
import { bareCode, carriesCode } from "../src/frontend/bagname.ts";
import { storyHits, taxaOfStory, withGenusPages } from "../src/frontend/globalsearch.ts";

const esc = (s: any) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const sp = (key: string, name: string, family: string, vernacular: string[], n = 10) => ({ key, name, family, genus: name.split(" ")[0], iucn: "LC", occurrence_count: n, vernacular });

test("one everyday name of two fishes is two rows, one fish on two maps is one", () => {
  const hit = (datasetId: string, label: string, keys: string[], detail: string) => ({ datasetId, datasetTitle: datasetId, kind: "common", label, detail, keys });
  const rows = speciesInMaps([hit("default", "Molly", ["P1"], "Poecilia sphenops"), hit("centrarchidae", "Molly", ["L1"], "Lepomis gulosus"), hit("invasive-watch", "Molly", ["P1"], "Poecilia sphenops")], 9);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows.map((r) => r.maps.map((m) => m.id)).sort(), [["centrarchidae"], ["default", "invasive-watch"]]);
});

test("“darter” finds the darters first, not what merely sounds like it on an earlier map", () => {
  const groups = [{ id: "characiformes", title: "Characins", entries: buildTaxonEntries({ key_type: "col", species: [sp("C1", "Characidium fasciatum", "Crenuchidae", ["South American darter"], 900)] }, null) },
    { id: "percidae", title: "Perches and darters", entries: buildTaxonEntries({ key_type: "col", species: [sp("E1", "Etheostoma caeruleum", "Percidae", ["Rainbow darter"], 500)] }, null) }];
  const hits = rankHits(otherHits(groups, searchOfGroup(searchTaxa, [{ kind: "genus", label: "Etheostoma" }]), "darter", 3, 6), "darter");
  assert.match(hits[0].detail + hits[0].label, /Etheostoma|Rainbow darter/);
  assert.ok(hits.some((h) => /Characidium|South American/.test(h.detail + h.label)), "the other darters stay");
});

test("CN is Canada in the watershed file of the USGS, and there only", () => {
  assert.equal(areaWords("CN,MI,NY,OH,PA"), "MI, NY, OH, PA and Canada");
  assert.equal(areaWords("CN"), "Canada");
  assert.match(unitDetail({ code: "12080201", name: "Lake Fork", states: "TX" }), /US watershed \(USGS HUC-8 12080201\).*not the lake itself/);
});

test("a DOI written with spaces becomes a link, and nothing else does", () => {
  const c = "Regan, C. T. (1914) Description of a new cyprinodont fish. Ann. Mag., 338. https: // doi. org / 10.1080 / 00222931408693488";
  assert.deepEqual(doiInText(c), { doi: "10.1080/00222931408693488", text: "Regan, C. T. (1914) Description of a new cyprinodont fish. Ann. Mag., 338." });
  assert.equal(doiInText("doi: 10.11646/ zootaxa. 4221.1.1").doi, "10.11646/zootaxa.4221.1.1");
  assert.equal(doiInText("https://doi.org/10.1577/1548-8446(2006)31[1:x]2.0.CO;2").doi, "10.1577/1548-8446(2006)31[1:x]2.0.CO;2");
  assert.equal(doiInText("Proceedings 10 (2) 5-8.").doi, "");
  assert.equal(tidyDoi("not a doi"), "");
  assert.match(publishedInHtml({ citation: c }, esc), /href="https:\/\/doi\.org\/10\.1080\/00222931408693488"/);
});

const doc = { species: { A: [["1", 1900, 30], ["2", 1950, 4]], B: [["1", 1990, 1]], C: [["2", 1990, 2]], D: [["3", 1990, 2]] } };
test("two basins of the simplified map: shared species, and those of one", () => {
  assert.deepEqual(twoBasins(doc, "1", "2"), { both: [["A", 30, 4]], onlyA: [["B", 1]], onlyB: [["C", 2]] });
  const html = twoBasinsHtml(twoBasins(doc, "1", "2"), { id: "1", name: "Chagres & coast" }, { id: "2", name: "Bayano" }, (k) => `Species ${k}`, "Cichlids");
  assert.match(html, /2 species recorded in <a href="\/river\?basin=1">Chagres &amp; coast<\/a>/);
  assert.match(html, /1 record</);
  assert.match(html, /No record does not mean that a species is absent/);
});

test("the simplified map is cut to the basins that hold the records, and knows what it shows", () => {
  const square = (x: number, y: number, d: number): [number, number][] => [[x, y], [x + d, y], [x + d, y + d], [x, y + d]];
  const view: any = { box: [-100, 15, -80, 35], places: [], basins: [{ id: "1", records: 97 }, { id: "2", records: 3 }], width: 600, height: 400, centre: (id: string) => (id === "1" ? [-89, 21] : [-98, 33]), name: () => "" };
  const shapes = new Map([["1", [square(-90, 20, 2)]], ["2", [square(-99, 32, 2)]]]);
  assert.deepEqual(focusOf(view, shapes), [square(-90, 20, 2)]);
  assert.equal(focusOf({ ...view, places: ["MX"] }, shapes)[0].length, 4);
  const b = boundsOf(closeFrame(focusOf(view, shapes), 600, 400));
  assert.ok(b.west < -90 && b.east > -88 && b.south < 20 && b.north > 22);
});

test("the still map draws basins and places in their colors, each to be chosen", () => {
  const f = stillFrame([[[[10, 5]]], [[[14, 8]]]], 600, 300, 7), svg = stillSvg({ focus: [], maxZoom: 7, what: "Map", cells: [{ id: "1", rings: [[[10, 5], [14, 5], [12, 8]]], color: "#0f766e", opacity: 0.5 }], dots: [{ id: "7", at: [12, 6], r: 5, color: "#c2410c", opacity: 0.9, title: "3 records" }, { id: "8", at: [-120, 6], r: 5, color: "#000", opacity: 1, title: "far" }] }, f);
  assert.match(svg, /<path data-still="1"[^>]*fill="#0f766e"/);
  assert.match(svg, /data-still="7" tabindex="0" role="button" aria-label="3 records"/);
  assert.ok(!svg.includes("far"), "outside the picture");
  const world = stillFrame([[[[-170, -50]]], [[[170, 60]]]], 700, 400, 6);
  assert.equal(world.w, 256 * 2 ** world.z, "the whole world once");
  assert.equal(spotIn([10, 5], f)!.every(Number.isFinite), true);
});

test("letters of a collecting code alone", () => {
  assert.equal(bareCode("TZL"), "TZL");
  assert.equal(carriesCode("Ruvu TZL 2016-3", "TZL"), true);
  assert.equal(carriesCode("Mutzlau", "TZL"), false);
});

test("stories are found by the species they show; a killifish genus leads to its history", () => {
  assert.deepEqual(taxaOfStory("/?dataset=default&taxon=species%3ALucania+goodei&v=1,2,3"), ["Lucania goodei"]);
  const hits = storyHits([{ id: "g", title: "Conservation", stories: [{ id: "cons-texas", title: "Springs of Texas" }] }] as any, (id) => (id === "cons-texas" ? "Springs of Texas" : id), "Lucania goodei", 5, () => "/?taxon=species%3ALucania+goodei");
  assert.equal(hits.length, 1);
  const pages = withGenusPages([], "Chromaphyosemion", { now: new Set(), old: new Set(["Chromaphyosemion"]), killi: new Set(["Chromaphyosemion"]) }, true);
  assert.ok(pages.some((p) => /Chromaphyosemion in the history of killifish names/.test(p.label)), JSON.stringify(pages));
});
