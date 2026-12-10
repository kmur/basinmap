import { test } from "node:test";
import assert from "node:assert/strict";
import { keysForName, rangeStatus, asksIntroduced, rangeQuestion, rangeReviewText, RANGE_STATUSES } from "../src/frontend/rangecheck.ts";

const entries = [
  { kind: "genus", label: "Poecilia", norm: "poecilia", speciesKeys: [1, 2] },
  { kind: "species", label: "Poecilia reticulata", norm: "poecilia reticulata", speciesKeys: [1] },
  { kind: "synonym", label: "Lebistes reticulatus", norm: "lebistes reticulatus", speciesKeys: [1] },
  { kind: "common", label: "guppy", norm: "guppy", speciesKeys: [1] },
];
// [hybas_id, first year, records, introduced]
const doc = { level: 8, species: { "1": [["7080000001", 1990, 12, 0], ["7080000002", 2001, 3, 3], ["7080000003", 0, 2, 1]] } };

test("names: accepted names and synonyms (with authorship), not genera or common names", () => {
  assert.deepEqual(keysForName(entries, "Poecilia reticulata"), [1]);
  assert.deepEqual(keysForName(entries, "  poecilia   reticulata Peters, 1859"), [1]);
  assert.deepEqual(keysForName(entries, "Lebistes reticulatus"), [1]);
  assert.deepEqual(keysForName(entries, "Poecilia"), []);
  assert.deepEqual(keysForName(entries, "guppy"), []);
  assert.deepEqual(keysForName(entries, "Poecilia wingei"), []);
  assert.deepEqual(keysForName([], "Poecilia reticulata"), []);
});

test("status of the point's basin for the species", () => {
  assert.equal(rangeStatus(doc, [1], "7080000001").status, "known_basin");
  assert.equal(rangeStatus(doc, [1], "7080000003").status, "known_basin", "some records not stated as introduced");
  assert.equal(rangeStatus(doc, [1], 7080000002).status, "introduced_only");
  const nb = rangeStatus(doc, [1], "7080000099");
  assert.equal(nb.status, "new_basin");
  assert.equal(nb.basins, 3);
  assert.equal(rangeStatus(doc, [1], null).status, "no_basin");
  assert.equal(rangeStatus(doc, [5], "7080000001").status, "not_in_map");
  assert.equal(rangeStatus(null, [1], "7080000001").status, "not_in_map");
  for (const s of ["new_basin", "introduced_only", "known_basin", "no_basin", "not_in_map"]) assert.ok(RANGE_STATUSES.includes(s));
});

test("asks only outside known basins", () => {
  assert.equal(asksIntroduced("new_basin"), true);
  assert.equal(asksIntroduced("introduced_only"), true);
  for (const s of ["known_basin", "no_basin", "not_in_map"]) assert.equal(asksIntroduced(s), false);
  assert.equal(rangeQuestion(rangeStatus(doc, [1], "7080000001"), "Poecilia reticulata", "7080000001", "level 8"), "");
  const q = rangeQuestion(rangeStatus(doc, [1], "7080000099"), "Poecilia reticulata", "7080000099", "level 8");
  assert.match(q, /no records of Poecilia reticulata in basin 7080000099 \(level 8\)/);
  assert.match(q, /recorded in 3 basins/);
  assert.match(q, /Was it introduced here\?$/);
  assert.match(rangeQuestion(rangeStatus(doc, [1], "7080000002"), "P r", "7080000002", ""), /only as introduced/);
});

test("reviewer text", () => {
  assert.equal(rangeReviewText("new_basin", "introduced"), "outside the basins where this map has records of the species; contributor says: introduced here");
  assert.equal(rangeReviewText(null, "uncertain"), "contributor says: not sure");
  assert.equal(rangeReviewText("known_basin", null), "in a basin with records of the species");
  assert.equal(rangeReviewText(null, null), "");
});
