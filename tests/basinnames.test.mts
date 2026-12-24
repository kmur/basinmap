import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { basinItems, basinPlaces, isCodeName, nameBasinInfo, nameOfBasin, parseBasinNames, withBasinName } from "../src/frontend/basinnames.ts";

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
  assert.deepEqual(nameOfBasin(names, { hybas_id: 7060557800, pfaf_id: 731804 }), { name: "Shenandoah", context: "Flows to the Potomac" });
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
