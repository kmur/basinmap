import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { arrange } from "../src/frontend/globalsearch.ts";
import { COLLECTORS, ICHTHYOLOGISTS, ILLUSTRATORS, pageHits } from "../src/frontend/sitepages.ts";

const urls = (q: string) => pageHits(q, 4).map((h) => h.act.url);

test("each collector is found by name, and the list is that of the page", () => {
  const people = JSON.parse(readFileSync(new URL("../src/frontend/data/collectors.json", import.meta.url), "utf-8")).people;
  assert.deepEqual(COLLECTORS.map((c) => c.slice(0, 2)), people.map((p: any) => [p.id, p.name]));
  for (const [q, id] of [["Scheel", "scheel"], ["radda", "radda"], ["jorgen scheel", "scheel"], ["gery", "gery"], ["Pürzl", "puerzl"], ["puerzl", "puerzl"], ["Thys", "thys"], ["wachters", "buytaert"], ["wild", "wildekamp"], ["Bates", "bates"], ["ansorge", "ansorge"], ["george latimer", "bates"]])
    assert.deepEqual(urls(q), [`/collector?who=${id}`], q);
});

test("the ichthyologists are found by name, and the list is that of their page", () => {
  const people = JSON.parse(readFileSync(new URL("../src/frontend/data/ichthyologists.json", import.meta.url), "utf-8")).people;
  assert.deepEqual(ICHTHYOLOGISTS.map((c) => c.slice(0, 2)), people.map((p: any) => [p.id, p.name]));
  for (const [q, id] of [["Günther", "guenther"], ["gunther", "guenther"], ["Guenther", "guenther"], ["trewavas", "trewavas"], ["lohberger", "lohberger"], ["kurt deckert", "deckert"]])
    assert.deepEqual(urls(q), [`/ichthyologists?who=${id}`], q);
  assert.equal(urls("ichthyologists")[0], "/ichthyologists");
  assert.deepEqual([urls("rondelet"), urls("latendresse"), urls("axelrod")], [["/collector#before"], ["/ichthyologists?who=latendresse"], ["/collector?who=axelrod"]]);
});

test("the illustrators are found by name, and the list is that of their page", () => {
  const people = JSON.parse(readFileSync(new URL("../src/frontend/data/illustrators.json", import.meta.url), "utf-8")).people;
  assert.deepEqual(ILLUSTRATORS.map((c) => c.slice(0, 2)), people.map((p: any) => [p.id, p.name]));
  assert.deepEqual(urls("burkhardt"), ["/illustrators?who=burkhardt"]);
});

test("the pages by what they are about", () => {
  assert.equal(urls("collectors")[0], "/collector");
  assert.equal(urls("killifish collector")[0], "/collector");
  assert.deepEqual(urls("killifish"), ["/collector", "/killi-names", "/bag"]);
  assert.equal(urls("old names")[0], "/killi-names");
  assert.deepEqual([urls("costa rica"), urls("ra"), urls("salmo trutta"), urls("heel")], [[], [], [], []]);
});

test("a collector asked for by name goes above the species named after them", () => {
  const first = (q: string) => arrange([{ group: "species", label: "x", detail: "", act: {} }, ...pageHits(q, 4)])[0].title;
  assert.deepEqual(["scheel", "Killifish collectors", "gery", "Fish collectors"].map(first), Array(4).fill("Collectors and pages"));
  assert.deepEqual(["wild", "killifish"].map(first), Array(2).fill("Species, genera and families"));
});

test("a word of a person's description does not put them above the fishes and rivers (2026-12-28)", () => {
  for (const [q, id] of [["tennessee", "latendresse"], ["betta", "mulyadi"], ["amazon", "calhamazon"], ["texas", "baldwin"]]) {
    const hit = pageHits(q, 4).find((h) => h.act.url.endsWith(`who=${id}`))!;
    assert.ok(hit && !hit.lead, `${q} still finds ${id}, but not first`);
  }
  assert.ok(pageHits("latendresse", 4)[0].lead);
  assert.deepEqual(pageHits("Eigenmann", 3).map((h) => h.label), ["Carl H. Eigenmann", "Rosa Smith Eigenmann", "Haseman’s Carnegie Museum Expedition"]);
});
