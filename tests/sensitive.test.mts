import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { WITHHELD, generalise, sensitiveReason, sensitiveSpeciesNames } from "../src/worker/sensitive.ts";
import { sensitiveInfo, sensitiveText, sensitiveBadgeHtml, sensitiveKeys, sensitiveByName } from "../src/frontend/sensitive.ts";

const doc = { schema: "basinmap-sensitive/1", species: { OP1: { name: "Oophaga pumilio", reasons: ["CITES II"], cites: "II" }, "7": { name: "X y", reasons: ["IUCN EN", "trade"] } } };
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

test("lookup by key, any key type", () => {
  assert.equal(sensitiveInfo(doc, "OP1").cites, "II");
  assert.equal(sensitiveInfo(doc, 7).name, "X y");
  assert.equal(sensitiveInfo(doc, "nope"), null);
  assert.equal(sensitiveInfo(null, "OP1"), null);
  assert.deepEqual(sensitiveKeys(doc, ["OP1", "Z", 7]), ["OP1", 7]);
});

test("badge and text", () => {
  assert.equal(sensitiveText(sensitiveInfo(doc, 7)), "Sensitive: IUCN EN, trade");
  const b = sensitiveBadgeHtml(sensitiveInfo(doc, "OP1"), esc);
  assert.match(b, /class="sens-badge"/);
  assert.match(b, /Sensitive: CITES II/);
  assert.match(b, /Public GBIF records stay on the map/);
  assert.equal(sensitiveBadgeHtml(null, esc), "");
});

test("lookup by written name for the submit form", () => {
  assert.equal(sensitiveByName(doc, "Oophaga pumilio (Schmidt, 1857)").cites, "II");
  assert.equal(sensitiveByName(doc, "oophaga  PUMILIO"), doc.species.OP1);
  assert.equal(sensitiveByName(doc, "Oophaga"), null);
  assert.equal(sensitiveByName(null, "Oophaga pumilio"), null);
});

test("species whose authors keep the site back: the worker's list is the pipeline's, and their public position is about a province", async () => {
  const listed = JSON.parse(readFileSync(new URL("../data-pipeline/sensitive_taxa.json", import.meta.url), "utf8")).withheld;
  assert.deepEqual([...WITHHELD].sort(), listed.map((t: any) => t.name.toLowerCase()).sort());
  const reason = sensitiveReason("Betta mulyadii Ding et al., 2025", "", false, await sensitiveSpeciesNames(undefined));
  const g = generalise(1.234, 101.567, 30, reason);
  assert.deepEqual([g.isSensitive, g.publicLat, g.publicLon, g.publicUncertaintyM], [1, 1, 102, 100000]);
});
