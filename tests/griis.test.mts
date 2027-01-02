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
  assert.equal(griisSummary(doc, "X1", name).split(". ")[0], "Listed as introduced in 1 country by GRIIS: Colombia");
  assert.match(griisSummary(doc, "G1", name), /2 countries by GRIIS: Puerto Rico \(invasive\), United States/);
  assert.equal(griisText(griisPlaces(doc, "X1"), name), "GRIIS (country-level): Colombia");
  assert.equal(griisText(griisPlaces(doc, "X1"), name, true), "GRIIS: introduced or moved in parts of Colombia; native or presumed native in this basin");
  assert.match(griisBadgeHtml(griisPlaces(doc, "X1"), name, (v: any) => String(v), true), /griis-native.*introduced or moved in parts of Colombia/);
});

test("a species not listed for this country but introduced elsewhere on its continent gets a regional hint (2026-12-13)", async () => {
  const G = await import("../src/frontend/griis.ts");
  const doc = { species: { GUP: { NG: { em: "introduced" }, CM: { em: "introduced", invasive: true }, KE: { em: "introduced" }, ZA: { em: "introduced" }, US: { em: "introduced" } },
    CAR: { GA: { em: "introduced" } } } };
  const name = (c: string) => ({ NG: "Nigeria", CM: "Cameroon", KE: "Kenya", ZA: "South Africa", GA: "Gabon" } as any)[c] || c;
  const g = G.griisSameContinent(doc, "GUP", { GA: 3 });
  assert.equal(g.length, 1);
  assert.equal(g[0].continent, "AF");
  assert.deepEqual(g[0].places.map((p: any) => p.country).sort(), ["CM", "KE", "NG", "ZA"], "not the US listing");
  assert.match(G.griisElsewhereText(g, name), /^Introduced elsewhere in Africa \(GRIIS\): Cameroon, Kenya, Nigeria \+1$/);
  assert.match(G.griisElsewhereBadgeHtml(g, name, (x: any) => String(x)), /Introduced elsewhere in Africa/);
  assert.deepEqual(G.griisSameContinent(doc, "CAR", { GA: 1 }), [], "listed for the country itself: the country tag says it");
  assert.deepEqual(G.griisSameContinent(doc, "NONE", { GA: 1 }), []);
  assert.equal(G.continentOf("ga"), "AF");
});

import { griisSummaryHtml } from "../src/frontend/griis.ts";
test("a long country list is folded with its number before it, a short one is not (2027-01-02)", () => {
  const codes = ["AR", "AU", "BR", "CA", "CL", "CN", "CO", "CR", "CU", "DE", "ES", "FR", "GB", "IN"];
  const doc = (n: number) => ({ species: { X: Object.fromEntries(codes.slice(0, n).map((c) => [c, { em: "introduced", invasive: c === "GB" }])) } });
  const long = griisSummaryHtml(doc(14), "X", (c: string) => `<${c}>`), short = griisSummaryHtml(doc(3), "X", (c: string) => c);
  assert.match(long, /<details><summary>Listed as introduced in 14 countries by GRIIS<\/summary>/);
  for (const c of codes) assert.ok(long.includes(`&lt;${c}&gt;`), c); // all are there, and escaped
  assert.ok(long.includes("A country can be on this list") && long.includes("Country-level only."));
  assert.ok(!short.includes("<details>") && short.includes("3 countries"));
  assert.equal(griisSummaryHtml(doc(3), "Y", (c: string) => c), "");
});
