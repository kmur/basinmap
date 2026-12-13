import { test } from "node:test";
import assert from "node:assert/strict";
import { mergeChecklists, mergedCounts, shortTitle } from "../src/frontend/basinmerge.ts";
import { checklistCsv } from "../src/frontend/report.ts";

const own = { id: "default", title: "Killifish (Cyprinodontiformes): worldwide", species: [
  { taxonKey: "NIM", scientificName: "Nimbapanchax viridis", family: "Nothobranchiidae", iucnRedListCategory: "NT", count: 8, firstYear: 1971, lastYear: 1977 },
  { taxonKey: "ROL", scientificName: "Epiplatys roloffi", family: "Nothobranchiidae", iucnRedListCategory: "EN", count: 2 }] };
const cichlids = { id: "cichlidae", title: "Cichlids (Cichlidae)", species: [
  { taxonKey: "TIL", scientificName: "Coptodon zillii", family: "Cichlidae", iucnRedListCategory: "LC", count: 30, firstYear: 1960, lastYear: 2001 },
  { taxonKey: "HEM", scientificName: "Hemichromis fasciatus", family: "Cichlidae", count: 4 }] };
const watch = { id: "invasive-watch", title: "Invasive freshwater fishes: watch list", species: [
  { taxonKey: "TIL", scientificName: "Coptodon zillii", family: "Cichlidae", iucnRedListCategory: "LC", count: 12, firstYear: 1955, lastYear: 2010 },
  { taxonKey: "NIM", scientificName: "Nimbapanchax viridis", family: "Nothobranchiidae", count: 3 }] };

test("a basin's checklist from all maps: one row per species, both maps named, records not added up", () => {
  const rows = mergeChecklists(own, [cichlids, watch]);
  assert.equal(rows.length, 4);
  const til = rows.find((r) => r.taxonKey === "TIL");
  assert.deepEqual(til.maps.map((m: any) => m.id), ["cichlidae", "invasive-watch"]);
  assert.equal(til.count, 30, "the larger count, not 42");
  assert.equal(til.firstYear, 1955);
  assert.equal(til.lastYear, 2010);
  assert.equal(til.own, false);
  const nim = rows.find((r) => r.taxonKey === "NIM");
  assert.equal(nim.own, true, "the open map's own entry wins");
  assert.equal(nim.iucnRedListCategory, "NT");
  assert.deepEqual(nim.maps.map((m: any) => m.id), ["default", "invasive-watch"]);
  assert.deepEqual(mergedCounts(rows), { total: 4, own: 2, other: 2 });
  assert.equal(shortTitle(own.title), "Killifish");
  assert.equal(shortTitle(watch.title), "Invasive freshwater fishes");
  assert.equal(shortTitle(""), "");
});

test("the checklist CSV names each species' maps when it covers several", () => {
  const rows = mergeChecklists(own, [cichlids]);
  const csv = checklistCsv(rows, { title: "Basin", version: "v1", doi: "x" }).trim().split("\n");
  assert.match(csv[1], /,maps$/);
  assert.match(csv.find((l) => l.startsWith("Coptodon"))!, /Cichlids$/);
  const plain = checklistCsv(own.species, { title: "Basin" }).trim().split("\n");
  assert.doesNotMatch(plain[1], /maps/, "a one-map checklist keeps its columns");
});
