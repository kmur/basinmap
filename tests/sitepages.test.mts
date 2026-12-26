import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { arrange } from "../src/frontend/globalsearch.ts";
import { COLLECTORS, pageHits } from "../src/frontend/sitepages.ts";

const urls = (q: string) => pageHits(q, 4).map((h) => h.act.url);

test("each collector is found by name, and the list is that of the page", () => {
  const people = JSON.parse(readFileSync(new URL("../src/frontend/data/collectors.json", import.meta.url), "utf-8")).people;
  assert.deepEqual(COLLECTORS.map((c) => c.slice(0, 2)), people.map((p: any) => [p.id, p.name]));
  for (const [q, id] of [["Scheel", "scheel"], ["radda", "radda"], ["jorgen scheel", "scheel"], ["gery", "gery"], ["Pürzl", "puerzl"], ["puerzl", "puerzl"], ["Thys", "thys"], ["wachters", "buytaert"], ["wild", "wildekamp"], ["Bates", "bates"], ["george latimer", "bates"]])
    assert.deepEqual(urls(q), [`/collector?who=${id}`], q);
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
