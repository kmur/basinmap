import { test } from "node:test";
import assert from "node:assert/strict";
import { basinsOf, coRecorded, groupKeys, shareText } from "../src/frontend/cooccur.ts";

const doc = { species: { A: { basins: 10, with: [["B", 6], ["C", 2], ["Z", 1], "junk"] }, B: { basins: 6, with: [] } } };
const rows = [{ key: "B", name: "Bee one", family: "F1", iucn: "EN" }, { key: "C", name: "Sea two", family: "F2", iucn: "" }];

test("companions with names and shares", () => {
  const r = coRecorded(doc, "A", rows);
  assert.deepEqual(r.map((x) => [x.key, x.name, x.shared, x.share]), [["B", "Bee one", 6, 0.6], ["C", "Sea two", 2, 0.2], ["Z", "Z", 1, 0.1]]);
  assert.equal(coRecorded(doc, "A", rows, 1).length, 1);
  assert.deepEqual(coRecorded(doc, "B", rows), []);
  assert.deepEqual(coRecorded(null, "A", rows), []);
  assert.equal(basinsOf(doc, "A"), 10);
  assert.equal(shareText(r[0], 10), "6 of its 10 basins (60%)");
  assert.deepEqual(groupKeys("A", r, 2), ["A", "B", "C"]);
});
