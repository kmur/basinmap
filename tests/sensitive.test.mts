import { test } from "node:test";
import assert from "node:assert/strict";
import { sensitiveInfo, sensitiveText, sensitiveBadgeHtml, sensitiveKeys } from "../src/frontend/sensitive.ts";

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
