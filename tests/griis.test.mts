import { test } from "node:test";
import assert from "node:assert/strict";
import { griisBadgeHtml, griisForCountries, griisPlaces, griisSummary, griisText } from "../src/frontend/griis.ts";

const esc = (s: any) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const name = (cc: string) => ({ US: "United States", CO: "Colombia", PR: "Puerto Rico" } as any)[cc] || cc;
const doc = { species: {
  G1: { US: { em: "introduced", invasive: false, names: ["Gambusia affinis"] }, PR: { em: "introduced", invasive: true, names: [] }, xx: {} },
  X1: { CO: { em: "introduced" } },
} };

test("places: invasive first, junk dropped", () => {
  assert.deepEqual(griisPlaces(doc, "G1").map((p) => p.country), ["PR", "US"]);
  assert.deepEqual(griisPlaces(doc, "nope"), []);
  assert.deepEqual(griisPlaces(null, "G1"), []);
});

test("only the basin's countries count", () => {
  assert.deepEqual(griisForCountries(doc, "G1", { US: 40, MX: 2 }).map((p) => p.country), ["US"]);
  assert.deepEqual(griisForCountries(doc, "G1", {}), []);
  assert.equal(griisBadgeHtml([], name, esc), "");
  const html = griisBadgeHtml(griisForCountries(doc, "G1", { US: 1, PR: 1 }), name, esc);
  assert.match(html, /GRIIS: invasive in Puerto Rico, United States/);
  assert.match(html, /not a statement about this basin/);
});

test("summary and plain text", () => {
  assert.equal(griisSummary(doc, "X1", name), "Listed as introduced in 1 country by GRIIS: Colombia.");
  assert.match(griisSummary(doc, "G1", name), /2 countries by GRIIS: Puerto Rico \(invasive\), United States/);
  assert.equal(griisText(griisPlaces(doc, "X1"), name), "GRIIS (country-level): Colombia");
});
