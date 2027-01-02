// Everyday names point at the right animal: no species goes by another's usual name, and the names that the Catalogue of Life
// gives to the wrong fish are gone from every generated file. The list of who shares a name was read by a person.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MISPLACED_NAMES, USUAL_NAMES } from "../src/frontend/usualnames.ts";
import { commonNames } from "../src/frontend/explore.ts";

const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const genera = JSON.parse(read("src/frontend/data/genera.json")).genera, lite = JSON.parse(read("src/frontend/data/species-lite.json")).species;
const rows: [string, string, string][] = Object.values(genera).flatMap((g: any) => (g.s || []).map((s: any[]) => [s[0], s[1], s[2]]));

/** Names that two animals do share: an older name of the same fish, or no better one in our sources. */
const SHARED = new Set(["Acipenser huso", "Botia almorhae", "Toxotes lorentzi", "Coregonus vandesius", "Electrophorus varii", "Glossogobius callidus", "Stenogobius laterisquamatus", "Hazeus ingressus", "Heteroplopomus barbatus"]);

test("no species is shown under another's usual name", () => {
  const owner = new Map(Object.entries(USUAL_NAMES).map(([species, name]) => [name.toLowerCase(), species]));
  assert.deepEqual(rows.filter(([, name, said]) => said && owner.has(said.toLowerCase()) && owner.get(said.toLowerCase()) !== name && !SHARED.has(name)).map(([, name, said]) => `${name}: ${said}`), []);
});

test("names of the wrong animal are in no generated file", () => {
  const wrong = (name: string, said: string) => (MISPLACED_NAMES[name] || []).includes(String(said || "").toLowerCase());
  for (const [key, name, said] of rows) { assert.ok(!wrong(name, said), `genera: ${name}, ${said}`); assert.ok(!wrong(name, lite[key]?.[0]), `species-lite: ${name}, ${lite[key]?.[0]}`); }
  for (const [name, list] of Object.entries(MISPLACED_NAMES)) {
    assert.ok(!list.includes(String(USUAL_NAMES[name] || "").toLowerCase()), name);
    assert.ok(list.every((n) => n === n.toLowerCase()), name);
  }
});

test("the page and the build leave out the same names", () => {
  const py = read("data-pipeline/species_lite.py").match(/\nMISPLACED = \{\n([\s\S]*?)\n\}/)![1];
  const there = Object.fromEntries([...py.matchAll(/^ {4}"([^"]+)": \{(.*?)\},?(?:\s*#.*)?$/gm)].map((m) => [m[1], [...m[2].matchAll(/"([^"]+)"/g)].map((n) => n[1]).sort()]));
  assert.deepEqual(there, Object.fromEntries(Object.entries(MISPLACED_NAMES).map(([k, v]) => [k, [...v].sort()])));
});

test("the examples of round 3", () => {
  const said = (name: string, vernacular: string[]) => commonNames({ name, vernacular }, true).main;
  assert.equal(said("Scaphirhynchus albus", ["White Sturgeon", "Pallid Sturgeon"]), "Pallid sturgeon");
  assert.notEqual(said("Ageneiosus inermis", ["Haplochromis Quads", "Manduba"]), "Haplochromis quads");
  assert.equal(said("Micropterus salmoides", ["Largemouth Bass", "Florida Bass"]), "Florida or largemouth bass");
  assert.equal(said("Coryphopterus glaucofraenum", ["Sand goby", "bridled goby"]), "Bridled goby");
  assert.equal(said("Glossogobius callidus", ["River Goby"]), "River goby");
});
