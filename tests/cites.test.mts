import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { citesBadgeHtml, citesOf, citesText } from "../src/frontend/cites.ts";
import { nearestZoom, sensitiveInfo } from "../src/frontend/sensitive.ts";

test("listings: a species' own before its genus's and family's", () => {
  const a = (n: string, f = "") => citesOf(n, f)?.appendix || "";
  assert.equal(a("Arapaima gigas"), "II");
  assert.equal(a("Arapaima agassizii"), "");
  assert.equal(a("Hypancistrus zebra (Isbrücker & Nijssen, 1991)"), "II"); // not Appendix I, as is often written
  assert.match(citesText(citesOf("Hypancistrus zebra")!), /zero quota/);
  assert.equal(a("Potamotrygon leopoldi"), "II");
  assert.deepEqual(citesOf("Potamotrygon motoro"), { appendix: "III", by: "Brazil and Colombia", note: "" });
  assert.equal(citesOf("Potamotrygon falkneri")!.by, "Brazil");
  assert.equal(a("Acipenser sturio", "Acipenseridae"), "I");
  assert.equal(a("Huso huso", "Acipenseridae"), "II");
  assert.equal(citesOf("Oophaga nova", "", [])!.appendix, "II");
  assert.equal(a("Alligator mississippiensis"), "II");
  assert.match(citesText(citesOf("Crocodylus porosus")!), /Appendix I: .*Australia.*Appendix II/);
  assert.equal(a("Crocodylus johnstoni"), "II");
  assert.equal(a("Danio rerio", "Danionidae"), "");
  assert.equal(citesBadgeHtml(null, String), "");
});

test("the frogs of the build's list have the same appendix here", () => {
  for (const t of JSON.parse(readFileSync(new URL("../data-pipeline/sensitive_taxa.json", import.meta.url), "utf8")).cites)
    assert.equal(citesOf(t.rank === "genus" ? `${t.name} x` : t.name)?.appendix, t.appendix, t.name);
});

test("trade and place are separate: a CITES fish is not by that alone sensitive, and a sensitive one is never opened close up", () => {
  const doc = { species: { E: { name: "Simpsonichthys exampla", reasons: ["IUCN EN"] } } };
  assert.equal(sensitiveInfo(doc, "ARAPAIMA"), null);
  assert.equal(nearestZoom(doc, ["A"]), 9);
  assert.equal(nearestZoom(doc, ["A", "E"]), 7);
  assert.equal(nearestZoom(doc, ["E"], 6), 6);
  assert.equal(nearestZoom(null, ["E"]), 9);
});
