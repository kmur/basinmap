import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { factsOf, followsRiver, SPECIES_WITH_FACTS, tiesHtml, toolUse } from "../src/frontend/ties.ts";
import { BLURRED_ABOUT, isBlurred, placesAbout } from "../src/frontend/sensitive.ts";

const read = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));

test("every mammal of the map has its facts with a source, and nothing else has", () => {
  const taxa = read("data-pipeline/datasets/freshwater-mammals.json");
  const names = [...taxa.taxa, ...(taxa.no_points || [])].map((t: any) => t.name);
  assert.deepEqual([...SPECIES_WITH_FACTS].sort(), [...new Set(names)].sort());
  for (const n of SPECIES_WITH_FACTS) {
    const f = factsOf(n)!;
    assert.ok(f.ties.length && f.say && /^https:\/\/(doi\.org|www\.iucnredlist\.org)\//.test(f.url), n);
  }
});

test("a tool that follows the river is not offered for an animal that walks over the divide", () => {
  assert.equal(toolUse("downstream", "Inia geoffrensis").use, "yes");
  assert.equal(toolUse("downstream", "Lutra lutra").use, "limits");
  assert.equal(toolUse("downstream", "Castor canadensis").use, "no");
  assert.equal(toolUse("climate", "Hydrochoerus hydrochaeris").use, "no");
  assert.equal(toolUse("climate", "Trichechus inunguis").use, "limits");
  for (const t of ["downstream", "climate", "environment"] as const) assert.deepEqual(toolUse(t, "Danio rerio"), { use: "yes", why: "" });
  assert.equal(followsRiver("Myocastor coypus"), false);
  assert.equal(followsRiver(undefined), true);
});

test("the section on a species page", () => {
  const esc = (s: any) => String(s);
  assert.match(tiesHtml("Lipotes vexillifer", esc), /Possibly Extinct.*February 18, 1916/s);
  assert.match(tiesHtml("Trichechus senegalensis (Link, 1795)", esc), /Also brackish or sea water/);
  assert.equal(tiesHtml("Danio rerio", esc), "");
});

test("the species whose places are rounded are those of the build", () => {
  const list = read("data-pipeline/sensitive_taxa.json").blurred.map((t: any) => t.name);
  assert.equal(list.length, 5);
  for (const n of list) { assert.ok(isBlurred(n), n); assert.equal(placesAbout(n), BLURRED_ABOUT); }
  assert.equal(isBlurred("Lutra lutra"), false);
  assert.match(placesAbout("Lutra lutra"), /as their publishers give them/);
});
