import { test } from "node:test";
import assert from "node:assert/strict";
import { climateOutliers, commonSet, differText, otherNames, overlapOf, overlapText, packFiles, pageOf, parseRefs, plainName, qualityChecks, qualityText, rangeOverlap, stripHtml, monthsSvg, type GbifFacts, type Pack, type Side } from "../src/frontend/sidebyside.ts";
import type { BasinUse } from "../src/frontend/profilesets.ts";

const use = (id: string, records = 5, more: Partial<BasinUse> = {}): BasinUse => ({ id, records, first: 1970, country: "BR", standing: "wild", label: "Documented native", why: "", checked: "a list", passes: true, native: true, ...more });
const row = (key: string, q: number[], unit = "°C") => ({ key, label: key, unit, q, weighted: q[3] });
const esc = (s: any) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const facts = (more: Partial<GbifFacts> = {}): GbifFacts => ({ total: 100, located: 40, wrongPlace: 1, uncertainty: [{ name: "50.0", count: 4 }, { name: "1000.0", count: 2 }, { name: "20000.0", count: 2 }], basis: [{ name: "PRESERVED_SPECIMEN", count: 90 }, { name: "HUMAN_OBSERVATION", count: 10 }],
  years: [{ name: "1950", count: 60 }, { name: "2020", count: 20 }], issues: [{ name: "RECORDED_DATE_INVALID", count: 3 }], nameIssues: [], datasets: [{ name: "x", count: 70 }], means: [{ name: "introduced", count: 2 }], degree: [{ name: "captive", count: 2 }, { name: "managed", count: 2 }],
  names: [{ name: "Paracheirodon axelrodi (Schultz, 1956)", count: 80 }, { name: "Cheirodon axelrodi Schultz, 1956", count: 17 }, { name: "BOLD:AAX2701", count: 3 }], ...more });

test("the address names two or three species with their maps, and nothing else gets through", () => {
  assert.deepEqual(parseRefs("characiformes:4CPDX,47SLW"), [{ dataset: "characiformes", key: "4CPDX" }, { dataset: "", key: "47SLW" }]); // the page finds its map
  assert.equal(parseRefs("a:1,b:2,c:3,d:4").length, 3);
  assert.equal(parseRefs("a:1,b:2,c:3,d:4", 9).length, 4, "the page names those it leaves out");
  assert.deepEqual(parseRefs("x:<b>,../y:1,,cichlidae:FN9R,cichlidae:FN9R"), [{ dataset: "cichlidae", key: "FN9R" }]);
  assert.equal(pageOf(parseRefs("characiformes:4CPDX,47SLW"), "all"), "/compare?species=characiformes:4CPDX,47SLW&basins=all");
  assert.equal(pageOf([]), "/compare");
  assert.equal(commonSet(["native", "checked"]), "checked");
});

test("shared basins: the scores, and what the sampling says of the rest", () => {
  const o = overlapOf(["11", "12", "13", "14"], ["13", "14", "15"]);
  assert.deepEqual([o.both, o.onlyA, o.onlyB], [["13", "14"], ["11", "12"], ["15"]]);
  assert.equal(o.jaccard, 2 / 5);
  assert.equal(o.sorensen, 4 / 7);
  assert.equal(o.simpson, 2 / 3);
  assert.match(overlapText(o, "A", "B", (id) => (id === "11" ? 2 : 4)), /2 river basins have records of both\. That is 50% of all basins with A and 67% of those with B\. Of the 3 basins with only one of them, 1 is little studied/);
  assert.match(overlapText(o, "A", "B", () => 4), /The 3 basins with only one of them are fairly well studied/);
  assert.match(overlapText(overlapOf(["41"], ["71"]), "A", "B", () => 1), /No river basin has records of both A and B\. They live in different parts of the world\.$/);
  assert.match(overlapText(overlapOf(["41", "71"], ["72"]), "A", "B", () => 1), /Of the 2 basins with only one of them in the parts of the world where both are known, 2 are little/);
  assert.equal(overlapOf([], ["1"]).jaccard, null);
  assert.match(overlapText(overlapOf([], ["1"]), "A", "B", () => 0), /A has no basin/);
});

test("climate: a difference is told only where the middle halves do not touch", () => {
  const a = [row("air_temp_c", [20, 24, 25, 26, 27, 28, 29])], b = [row("air_temp_c", [5, 8, 10, 12, 14, 26, 27])];
  assert.match(differText(a, b, "A", "B", 9, 9), /^The basins of A are warmer \(middle basin 26 against 12 °C\) than those of B\.$/);
  assert.match(differText(b, a, "B", "A", 9, 3), /cooler.*A has only 3 basins/);
  assert.equal(differText(a, a, "A", "B", 9, 9), "");
  assert.equal(rangeOverlap(a[0], a[0]), 1);
  assert.equal(rangeOverlap(a[0], b[0]), 0.5);
  assert.match(stripHtml([a[0], undefined], ["<A>", "B"], ["#111", "#222"], esc), /&lt;A>[\s\S]*no values/);
  assert.equal(monthsSvg([null], ["A"], ["#111"], "Rain", "mm", [], esc), "");
});

test("names as published: the author goes, a subspecies is no other name, a barcode no name", () => {
  assert.equal(plainName("Cheirodon axelrodi Schultz, 1956"), "Cheirodon axelrodi");
  assert.equal(plainName("Salmo trutta f. fario Linnaeus, 1758"), "Salmo trutta fario");
  assert.equal(plainName("Poecilichthys caeruleus (Storer, 1845)"), "Poecilichthys caeruleus");
  assert.deepEqual(otherNames([{ name: "Salmo trutta fario Linnaeus, 1758", count: 5 }, { name: "Salmo fario Linnaeus, 1758", count: 2 }, { name: "BOLD:1", count: 1 }], "Salmo trutta"), [{ name: "Salmo fario", count: 2 }]);
});

test("record quality: counts out of what each can be asked of, and the first things to mind", () => {
  const c = qualityChecks(facts(), "Paracheirodon axelrodi", 2026), at = (id: string) => { const x = c.find((y) => y.id === id)!; return [x.n, x.of]; };
  assert.deepEqual(at("located"), [40, 100]);
  assert.deepEqual(at("stated"), [8, 40]);
  assert.deepEqual(at("within1km"), [6, 40]);
  assert.deepEqual(at("over10km"), [2, 40]);
  assert.deepEqual(at("kept"), [90, 100]);
  assert.deepEqual(at("captive"), [2, 100]); // captive and managed say the same of the same records
  assert.deepEqual(at("othername"), [17, 100]);
  assert.deepEqual(at("dna"), [3, 100]);
  assert.deepEqual(at("dated"), [80, 100]);
  assert.deepEqual(at("recent"), [20, 100]);
  const t = qualityText(c, [use("1")]);
  assert.equal(t.length, 3);
  assert.match(t[0], /^60% of its records have no coordinates/);
  assert.deepEqual(qualityText(qualityChecks(facts({ total: 0, located: 0 }), "X y", 2026), []), ["GBIF has no records of it."]);
});

test("a basin whose climate lies far from the others is named; a handful of basins names none", () => {
  const cols = ["pfaf_id", "lon", "lat", "air_temp_c"], temps = [26, 26.2, 26.4, 26.6, 26.8, 27, 27.2, -4.9];
  const env = new Map(temps.map((t, i) => [String(i), ["1", 0, 0, t]]));
  assert.deepEqual(climateOutliers(temps.map((_, i) => use(String(i))), env, cols), [{ id: "7", what: "air temperature", value: -4.9 }]);
  assert.deepEqual(climateOutliers([use("0"), use("7")], env, cols), []);
});

test("the package says what it stands on, and leaves FishBase out", () => {
  const side = (name: string, ids: string[]): Side => ({ name, common: "", key: "K1", dataset: "cichlidae", mapTitle: "Cichlids", family: "Cichlidae", iucn: "LC", version: "v1", made: "2026-12-01", doi: "10.15468/dl.x", gbifCreated: "2026-11-01", taxonomy: "Catalogue of Life 2026", uses: [...ids.map((i) => use(i)), use("9", 1, { standing: "doubtful", native: false, passes: false, why: 'Far, "very"', label: "Uncertain record" })], used: ids.map((i) => use(i)),
    rows: [row("air_temp_c", [20, 24, 25, 26, 27, 28, 29])], n: ids.length, months: null, checks: qualityChecks(facts(), name, 2026), asked: "2026-12-26", notes: [], basinName: (id) => `River ${id}` });
  const p: Pack = { sides: [side("A a", ["1", "2"]), side("B b", ["2", "3"])], set: "native", link: "https://x/compare", today: "2026-12-26", build: "abc", studied: () => 1, citations: "GBIF.org", bibtex: "@misc{}", ris: "TY  - DATA" };
  const files = new Map(packFiles(p).map(([n, t]) => [n, t]));
  assert.deepEqual([...files.keys()], ["README.txt", "species.csv", "basins.csv", "overlap.csv", "environment.csv", "monthly.csv", "quality.csv", "citations.txt", "citations.bib", "citations.ris"]);
  const readme = files.get("README.txt")!;
  for (const need of ["Native basins", "release v1", "10.15468/dl.x", "https://x/compare", "METHODS", "TO CITE", "GBIF.org", "Site build abc"]) assert.ok(readme.includes(need), need);
  assert.match(files.get("overlap.csv")!, /A a,B b,2,2,1,1,1,0\.3333,0\.5000,0\.5000,2,2\r\n/);
  assert.match(files.get("basins.csv")!, /A a,9,River 9,BR,1,1970,no,Uncertain record,"Far, ""very""",a list,1/);
  assert.ok(![...files.values()].some((t) => /FishBase/i.test(t)));
});
