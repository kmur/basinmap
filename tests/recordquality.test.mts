import { test } from "node:test";
import assert from "node:assert/strict";
import { companions, gbifAround, recordedAgain, strayInCountry, toCheckHtml, withFar } from "../src/frontend/recordquality.ts";
import { judgeBasins } from "../src/frontend/profilesets.ts";
import { regionFitBounds } from "../src/frontend/explore.ts";
import { atRisk, mergeLife, standingOf } from "../src/frontend/riverlife.ts";
import { doubtfulInPlace, againIn } from "../src/frontend/placedoubt.ts";
const esc = (s: any) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");

test("recorded again and again: many, recent, over some years", () => {
  assert.equal(recordedAgain(87, 2017), true);
  assert.equal(recordedAgain(87, 2017, 2026), true);
  assert.equal(recordedAgain(40, 2008, 2009), false); // one survey
  assert.equal(recordedAgain(40, 1911, 2020), false); // a museum's old lot
  assert.equal(recordedAgain(4, 2008, 2020), false);
});

const doc = { schema: "basinmap-far-basins/1", maps: { frogs: "v1" }, basins: { "6030011780": { FROG: 4 } } };
const entry = { basin: { occurrence_count: 14, pfaf_id: "633" }, countries: { BR: 14 }, species: [
  { taxonKey: "FROG", scientificName: "Oophaga exampla", family: "Dendrobatidae", iucnRedListCategory: "CR", count: 4, firstYear: 2008 },
  { taxonKey: "HERE", scientificName: "Ameerega exampla", family: "Dendrobatidae", iucnRedListCategory: "EN", count: 10, firstYear: 2008 }] };

test("a great basin's list gets the flags its release lost, for that release only", () => {
  const fixed = withFar(entry, "frogs", "v1", "6030011780", doc);
  assert.equal(fixed.species[0].far, 4);
  assert.equal(fixed.species[1].far, undefined);
  assert.equal(withFar(entry, "frogs", "v2", "6030011780", doc), entry);
  assert.equal(withFar(entry, "frogs", "v1", "6030000000", doc), entry);
  assert.equal(withFar(entry, "frogs", "v1", "6030011780", null), entry);
  const threatened = (e: any) => mergeLife([{ id: "dendrobatidae", title: "", entry: e }], null, "6030011780", -45, -15).species.filter(atRisk).map((s) => s.key);
  assert.deepEqual(threatened(entry).sort(), ["FROG", "HERE"]);
  assert.deepEqual(threatened(fixed), ["HERE"]); // no longer a threatened species of the river, and still listed
  assert.equal(mergeLife([{ id: "dendrobatidae", title: "", entry: fixed }], null, "6030011780", -45, -15).species.length, 2);
});

test("a stray: doubtful with few records, possibly introduced when recorded again and again", () => {
  const sp = (count: number, firstYear: number, lastYear: number) => standingOf({ scientificName: "Cichla exampla", taxonKey: "C", family: "Cichlidae", map: "cichlidae", count, firstYear, lastYear }, "4060020220", ["SG"], [], "4").standing;
  assert.equal(sp(1, 2016, 2016), "doubtful");
  assert.equal(sp(87, 2017, 2026), "maybe");
  assert.equal(sp(200, 2017, 2026), "introduced");
  const lite = { species: { C: ["", "", "4"] } }, spread = { basin_info: { "4060020220": ["", "SG"] }, species: { C: [["4060020220", 2017, 87, 0]] } };
  const at = (again?: any) => doubtfulInPlace([{ key: "C", name: "Cichla exampla", count: 87 }], "SG", lite, undefined, undefined, again).size;
  assert.deepEqual([at(), at(againIn(spread, "SG"))], [1, 0]);
});

test("the first view leaves out the countries where the species is a stray", () => {
  const countries = { countries: [{ code: "BR", continent: "SA", bbox: [-74, -34, -34, 5], species: [{ key: "C", count: 300 }] }, { code: "SG", continent: "AS", bbox: [103, 1, 104, 2], species: [{ key: "C", count: 91 }] }] };
  const box = [-60, -20, 104, 2];
  assert.deepEqual(regionFitBounds(["C"], countries, box), box); // under 85 percent at home
  assert.deepEqual(regionFitBounds(["C"], countries, box, 0.85, (_k, c) => strayInCountry("4", c)), [-60, -20, -34, 2]);
  assert.equal(strayInCountry("4", "MY"), false); // Malaysia reaches into two parts
  assert.equal(strayInCountry("", "SG"), false);
});

test("the company of a species: over its accepted basins, without other strays", () => {
  const rows = { C: [["61", 1990, 9, 0], ["41", 2017, 87, 0]], A: [["61", 1990, 3, 0]], B: [["41", 1990, 3, 0]], S: [["61", 1960, 1, 0]], I: [["61", 1960, 1, 1]] };
  const got = companions(rows, "C", new Set(["61"]), (k) => (k === "S" || k === "I" ? "6" : ""));
  assert.deepEqual(got, { basins: 1, with: [["A", 1], ["I", 1]] });
});

test("records to check: reason, count and a link to the records; nothing without any", () => {
  const u = (id: string, passes: boolean) => ({ id, records: 4, first: 2008, country: "BR", passes, label: "Uncertain record", why: "Far <away>." });
  const link = () => gbifAround("FROG", "col", -46.17, -17.74);
  const html = toCheckHtml([u("1", false), u("2", true)], () => "São Francisco", () => "Brazil", link, esc);
  assert.match(html, /4 of its 8 records/);
  assert.match(html, /São Francisco<\/strong>, Brazil: 4 records, the first of 2008\. Far &lt;away>\./);
  assert.match(html, /checklist_key=[^&]+&amp;taxon_key=FROG&amp;geometry=POLYGON/);
  assert.equal(toCheckHtml([u("2", true)], String, String, link, esc), "");
});

test("Singapore's peacock bass: introduced, by a published survey, and out of its native range; elsewhere in Asia still to check", () => {
  const facts = { key: "V7QY", name: "Cichla piquiti", family: "Cichlidae", map: "cichlidae", bbox: null } as any;
  const env = new Map<string, any[]>([["4060020220", ["444055", 103.5, 2.1]], ["4060046380", ["437001", 121, 23.6]], ["6060000010", ["624100", -48, -10]]]);
  const uses = judgeBasins(facts, [["4060020220", 2017, 87, 0], ["4060046380", 2016, 1, 0], ["6060000010", 1950, 60, 0]], { "4060020220": ["", "SG"], "4060046380": ["", "TW"], "6060000010": ["", "BR"] }, env, { species: { V7QY: ["Azul peacock bass", "BR PY", "4"] } }, {});
  assert.deepEqual(uses.map((x) => [x.label, x.passes, x.native, Boolean(x.abroad)]), [["Documented introduced", true, false, true], ["Uncertain record", false, false, false], ["Documented native", true, true, false]]);
  const html = toCheckHtml(uses, String, String, () => "", esc);
  assert.match(html, /Records to check<\/h3>[\s\S]*TW: 1 record,[\s\S]*Introduced far from home<\/h3>[\s\S]*SG: 87 records[\s\S]*survey/);
});

test("no frog, crayfish or mussel is called a fish in the reasons", () => {
  for (const [name, family, map] of [["Procambarus clarkii", "Cambaridae", "crayfish"], ["Oophaga histrionica", "Dendrobatidae", "dendrobatidae"], ["Unio pictorum", "Unionidae", "unionida"]]) for (const count of [1, 3, 30, 200]) for (const region of "123456789") {
    const st = standingOf({ scientificName: name, taxonKey: "x", family, map, count, firstYear: 2000 } as any, `${region}060000010`, ["XX"], [], `${region}!`);
    assert.doesNotMatch(st.why, /\bfish/, `${name} ${region} ${count}: ${st.why}`);
  }
});
