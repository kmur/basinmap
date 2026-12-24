import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { addHucNames, hucBasinName, basinItems, basinPlaces, isCodeName, nameBasinInfo, nameOfBasin, parseBasinNames, withBasinName } from "../src/frontend/basinnames.ts";

const raw = JSON.parse(readFileSync(new URL("../src/frontend/data/basin-names.json", import.meta.url), "utf-8"));
const names = parseBasinNames(raw);

test("the shipped names file: every row is read, and no two named basins share a name", () => {
  assert.ok(raw.basins.length > 400);
  assert.equal(names.byId.size, raw.basins.length);
  assert.equal(names.byPfaf.size, raw.basins.length);
  const own = raw.basins.filter((b: any) => b.match !== "unmatched").map((b: any) => b.name);
  assert.equal(new Set(own).size, own.length);
  for (const b of raw.basins) assert.ok(["matched", "hand", "unmatched"].includes(b.match) && b.context, b.pfaf_id);
});

test("bad rows and other files are left out", () => {
  assert.equal(parseBasinNames(null).byId.size, 0);
  assert.equal(parseBasinNames({ schema: "x", basins: raw.basins }).byId.size, 0);
  assert.equal(parseBasinNames({ schema: raw.schema, basins: [{ hybas_id: "1", pfaf_id: "2", name: "A" }, { hybas_id: "7060557800", pfaf_id: "731804" }] }).byId.size, 0);
});

test("a basin's own name, a finer basin inside it, and basins without a name", () => {
  assert.deepEqual(nameOfBasin(names, { hybas_id: 7060557800, pfaf_id: 731804 }), { name: "Shenandoah", context: "Flows to the Potomac", source: "river" });
  assert.equal(nameOfBasin(names, { hybas_id: "7080557800", pfaf_id: "73180412" })?.name, "Part of Shenandoah");
  assert.equal(nameOfBasin(names, { hybas_id: "7030000000", pfaf_id: "731" }), null, "a larger basin does not take the name of one inside it");
  assert.equal(nameOfBasin(names, { hybas_id: "4060000010", pfaf_id: "411111" }), null);
  assert.equal(nameOfBasin(null, { hybas_id: "7060557800" }), null);
});

test("only code names are replaced", () => {
  assert.ok(isCodeName("HydroBASINS 731804") && isCodeName("") && isCodeName("Basin 7060557800") && !isCodeName("McKenzie River"));
  assert.equal(withBasinName(names, { hybas_id: "7060557800", pfaf_id: "731804", basin_name: "HydroBASINS 731804" }).basin_name, "Shenandoah");
  assert.equal(withBasinName(names, { hybas_id: "7060557800", pfaf_id: "731804", basin_name: "Island 2 (US)" }).basin_name, "Island 2 (US)");
  const info: any = { "7060557800": ["HydroBASINS 731804", "US"], "1": ["HydroBASINS 5", "FR"] };
  nameBasinInfo(names, info);
  assert.deepEqual(info, { "7060557800": ["Shenandoah", "US"], "1": ["HydroBASINS 5", "FR"] });
});

test("search finds basins by name, other names and accents, never the nameless tributaries", () => {
  assert.equal(basinItems(names, "potomac river", "06", 5)[0].label.includes("Potomac"), true);
  assert.equal(basinItems(names, "thames", "06", 5)[0].label, "Thames");
  assert.equal(basinItems(names, "oubangui", "06", 3)[0].label.startsWith("Ubangi") || basinItems(names, "oubangui", "06", 3)[0].label.includes("Ubangi"), true);
  assert.ok(basinItems(names, "djerem", "06", 5).length > 0);
  assert.deepEqual(basinItems(names, "tributary", "06", 5), []);
  assert.deepEqual(basinItems(names, "thames", "08", 5), []);
  assert.deepEqual(basinItems(names, "th", "06", 5), []);
});

test("the countries on the second line", () => {
  assert.equal(basinPlaces(["Gabon"]), "Gabon");
  assert.equal(basinPlaces(["A", "B", "C", "D"]), "A, B and 2 more");
  assert.equal(basinPlaces([]), "");
});

test("US basins take their names from HUC-8 watersheds", () => {
  const e = (name: string, pct: number, states = "LA") => ({ name, pct, states });
  assert.equal(hucBasinName([e("Bayou Teche", 42), e("Atchafalaya", 32), e("Lower Grand", 12)]), "Bayou Teche and Atchafalaya");
  assert.equal(hucBasinName([e("Upper Coosa", 45), e("Lower Coosa", 40)]), "Coosa");
  assert.equal(hucBasinName([e("Etowah", 62), e("Upper Coosa", 30)]), "Etowah");
  assert.equal(hucBasinName([e("St. Croix", 30)]), "", "mostly outside the HUC-8s");
  assert.equal(hucBasinName([]), "");
  const n = parseBasinNames(raw);
  const rows: any = { "7060000001": [e("Bayou Teche", 42), e("Atchafalaya", 32)], "7080000001": [e("Bayou Teche", 97)], "7080000002": [e("South Fork Shenandoah", 90, "VA")], "7060557800": [e("South Fork Shenandoah", 55, "VA")] };
  addHucNames(n, "06", ["7060000001", "7060557800"], (id) => rows[id]);
  addHucNames(n, "08", ["7080000001", "7080000002"], (id) => rows[id]);
  assert.deepEqual(nameOfBasin(n, { hybas_id: "7060000001", pfaf_id: "742999" }), { name: "Bayou Teche and Atchafalaya", context: "LA", source: "huc" });
  assert.equal(nameOfBasin(n, { hybas_id: "7080000001", pfaf_id: "74299901" })?.name, "Part of Bayou Teche");
  assert.deepEqual(nameOfBasin(n, { hybas_id: "7080000002", pfaf_id: "73180401" }), { name: "Part of South Fork Shenandoah", context: "Within Shenandoah", source: "huc" });
  assert.equal(nameOfBasin(n, { hybas_id: "7060557800", pfaf_id: "731804" })?.name, "Shenandoah", "a river name wins");
  assert.equal(basinItems(n, "atchafalaya", "06", 5)[0].label, "Bayou Teche and Atchafalaya");
});
