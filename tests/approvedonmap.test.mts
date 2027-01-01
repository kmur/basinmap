// 2027-01-01: one file of approved observations serves every map; each map shows its own species only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { approvedOnMap } from "../src/frontend/types.ts";

const obs = (scientificName: string): any => ({ type: "Feature", geometry: null, properties: { scientificName } });
const all = ["Oncorhynchus kisutch", "Periophthalmus barbarus", "Gobius niger jozo", "Faxonius rusticus"].map(obs);
const on = (entries: [string, string][], watch = false) => approvedOnMap(all, entries.map(([kind, label]) => ({ kind, label })), watch).map((f) => (f.properties as any).scientificName);

test("a salmon is not among the gobies", () => {
  assert.deepEqual(on([["genus", "Periophthalmus"], ["species", "Periophthalmus barbarus"], ["synonym", "Gobius niger"]]), ["Periophthalmus barbarus", "Gobius niger jozo"]);
});
test("a species new to the map comes with its genus, but not on the watch list", () => {
  assert.deepEqual(on([["genus", "Oncorhynchus"], ["species", "Oncorhynchus mykiss"]]), ["Oncorhynchus kisutch"]);
  assert.deepEqual(on([["genus", "Oncorhynchus"], ["species", "Oncorhynchus mykiss"]], true), []);
});
test("a release without a list of names keeps them all", () => assert.equal(on([]).length, 4));
