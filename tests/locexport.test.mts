import { test } from "node:test";
import assert from "node:assert/strict";
import { localitiesTable, tableCsv, projectJson, parseProject, printableHtml, PROJECT_SCHEMA } from "../src/frontend/locexport.ts";
import { readTable, suggestMapping, reviewRows, acceptedRows, speciesGroups, cleanName } from "../src/frontend/localities.ts";

const levels = [
  { key: "08", level: 8, primary: false },
  { key: "06", level: 6, primary: true },
  { key: "03", level: 3, primary: false },
];

function sample() {
  const t = readTable('species,lat,lon,locality\nOophaga pumilio Schmidt,9.3312,-82.2405,"Bocas, Panama"\nDendrobates auratus,9.15,-79.85,Gamboa\n');
  const rows = acceptedRows(reviewRows(t, suggestMapping(t)));
  const groups = speciesGroups(rows, ["#d55e00", "#0072b2"]);
  const matches = { "Oophaga pumilio": { status: "exact", label: "Oophaga pumilio" }, "Dendrobates auratus": { status: "spelling", label: "Dendrobates auratus" } };
  const assign = {
    1: { "06": null, "03": { hybas_id: "7030000010", basin_name: "Central America", pfaf_id: "754" }, "08": null },
    2: { "06": { hybas_id: "7060055450", basin_name: "Chagres", pfaf_id: "753908", sub_area_km2: 1234.5, up_area_km2: 3300,
      env_air_temp_c: 26.1, env_precip_mm: 2600, env_elevation_m: 140, env_t01: 25.5 }, "03": { hybas_id: "7030000010", basin_name: "Central America", pfaf_id: "754" } },
  };
  return { rows, groups, matches, assign };
}

test("CSV: basins at every level, the primary level's environment values, outside points marked", () => {
  const { rows, groups, matches, assign } = sample();
  const t = localitiesTable(rows, groups, matches, assign, levels, cleanName, { 1: { props: { hybas_id: "7060055450" }, km: 0.734 } });
  assert.equal(t.rows[0][t.header.indexOf("l06_nearest_hybas_id")], "7060055450");
  assert.equal(t.rows[0][t.header.indexOf("l06_nearest_km")], 0.73);
  assert.equal(t.rows[1][t.header.indexOf("l06_nearest_hybas_id")], "", "inside points have no hint");
  assert.deepEqual(t.header.slice(0, 5), ["row", "key_number", "species_as_written", "matched_name", "name_match"]);
  assert.ok(t.header.indexOf("l03_hybas_id") < t.header.indexOf("l06_hybas_id"), "levels coarse to fine");
  assert.ok(t.header.includes("l06_air_temp_c") && t.header.includes("l06_precip_mm") && t.header.includes("l06_elevation_m"));
  assert.ok(!t.header.includes("l06_forest_pc"), "no column for a value no point has");
  assert.ok(!t.header.some((h) => /t01/.test(h)), "monthly values left out");
  const H = (name: string, i: number) => t.rows[i][t.header.indexOf(name)];
  assert.equal(H("l06_hybas_id", 0), "outside");
  assert.equal(H("l03_basin_name", 0), "Central America");
  assert.equal(H("l08_hybas_id", 1), "", "level not assigned yet");
  assert.equal(H("l06_air_temp_c", 1), 26.1);
  assert.equal(H("matched_name", 0), "Oophaga pumilio");
  assert.equal(H("name_match", 1), "spelling");
  const csv = tableCsv(t);
  assert.ok(csv.includes('"Bocas, Panama"'));
  assert.equal(csv.trim().split("\n").length, 3);
});

test("project files round-trip and refuse anything else", () => {
  const text = projectJson({ text: "species,lat,lon\nA aa,1,2\n", mapping: { lat: 1, lon: 2, coords: -1, species: 0, locality: -1, date: -1, id: -1, notes: -1 },
    fixes: { 3: { lat: "45.12", lon: "120.55", edited: false, swapped: true } }, excluded: [5], size: "l", showOnMap: false, dataset: "dendrobatidae", saved: "2026-12-10T12:00:00Z" });
  assert.ok(text.includes(PROJECT_SCHEMA));
  const p = parseProject(text);
  assert.ok(p);
  assert.equal(p.text, "species,lat,lon\nA aa,1,2\n");
  assert.equal(p.mapping.lat, 1);
  assert.deepEqual(p.fixes["3"], { lat: "45.12", lon: "120.55", edited: false, swapped: true });
  assert.deepEqual(p.excluded, [5]);
  assert.equal(p.size, "l");
  assert.equal(p.showOnMap, false);
  assert.equal(parseProject('{"type":"FeatureCollection","features":[]}'), null);
  assert.equal(parseProject("not json"), null);
  const odd = parseProject(JSON.stringify({ schema: PROJECT_SCHEMA, text: "x", mapping: { lat: "evil" }, fixes: { "../a": {} }, excluded: ["2", -1, "x"], size: "huge" }));
  assert.ok(odd);
  assert.equal(odd.mapping.lat, -1);
  assert.deepEqual(odd.fixes, {});
  assert.deepEqual(odd.excluded, [2]);
  assert.equal(odd.size, "m");
});

test("printable list escapes everything it shows", () => {
  const { rows, groups, matches, assign } = sample();
  rows[0].locality = '<script>alert("x")</script>';
  const t = localitiesTable(rows, groups, matches, assign, levels, cleanName);
  const html = printableHtml({ title: "My <list>", mapTitle: "Poison dart frogs", version: "v0.1.0-dendrobatidae", generated: "2026-12-10T12:00:00Z",
    mapImage: "data:image/png;base64,AAAA", groups, matches, table: t, primaryKey: "06", levelLabel: "level 6", summary: "1 of 2 points in a level 6 basin", sources: ["GBIF"] });
  assert.ok(!html.includes("<script>alert"));
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(html.includes("My &lt;list&gt;"));
  assert.ok(html.includes("Chagres") && html.includes("7060055450"));
  assert.ok(html.includes("possible spelling: Dendrobates auratus?"));
  assert.ok(html.includes('id="pl-print"'));
});

test("a GBIF-chosen place survives saving and opening a project, and shows in the table (2026-12-11)", () => {
  const text = projectJson({ text: "species,locality\nAphyosemion australe,Cap Esterias\n", mapping: null, excluded: [], options: {},
    fixes: { 1: { lat: "0.62", lon: "9.35", edited: false, swapped: false, placed: { text: "Cap Esterias<script>", gbifID: "12", country: "GAB" } } } } as any);
  const p: any = parseProject(text);
  assert.deepEqual(p.fixes["1"].placed, { text: "Cap Esterias<script>", gbifID: 12, country: "GA" });
  const rs = acceptedRows(reviewRows(readTable("species,lat,lon,locality\nAphyosemion australe,0.62,9.35,Cap Esterias\n"),
    suggestMapping(readTable("species,lat,lon,locality\nAphyosemion australe,0.62,9.35,Cap Esterias\n")))).map((r: any) => ({ ...r, placed: { text: "Cap Esterias", gbifID: 12 } }));
  const t = localitiesTable(rs, speciesGroups(rs, ["#d55e00"]), {}, {}, levels, cleanName);
  assert.ok(JSON.stringify(t).includes("place from the GBIF locality “Cap Esterias” (GBIF record 12), chosen by hand; approximate"));
});
