import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { animals, groupsOf, mainType, matching, speciesBy, yearsOf, type Author, type Named } from "../src/frontend/ichthyologists.ts";

const read = (n: string) => JSON.parse(readFileSync(new URL(`../src/frontend/data/${n}.json`, import.meta.url), "utf-8"));
const row = (s: string, more: Partial<Named> = {}): Named => ({ s, a: "Trewavas, 1935", y: 1935, o: "Cichlids", ...more });
const rows = [row("A one", { k: "A", m: "cichlidae", t: [{ t: "Paratype", c: "MW", w: "Christy" }, { t: "Holotype", c: "MW", w: "Christy", p: "Lake Nyasa" }] }),
  row("A two", { k: "B", m: "cichlidae", y: 1937, t: [{ t: "Syntype", c: "TZ", w: "Christy" }] }), row("A three", { k: "C", m: "invasive-watch" }), row("B four", { o: "Other fishes", k: "D", m: "x" }), row("B five", { o: "Other fishes", k: "E", m: "x" })];

test("a series of type specimens counts as one species, and the holotype stands for it", () => {
  assert.deepEqual(speciesBy(rows, "w"), [["Christy", 2]]);
  assert.deepEqual(speciesBy(rows, "c"), [["MW", 1], ["TZ", 1]]);
  assert.equal(mainType(rows[0])!.t, "Holotype");
  assert.deepEqual(yearsOf(rows).map((y) => y.n), [4, 0, 1]);
});

test("a group opens on the map that shows most of it; other fishes share no map", () => {
  const [first, other] = groupsOf({ short: "Trewavas", species: rows } as Author);
  assert.deepEqual([first.name, first.n, first.shown, first.url], ["Cichlids", 3, 2, "/?dataset=cichlidae&species=A,B&label=Named%20by%20Trewavas"]);
  assert.deepEqual([other.name, other.url], ["Other fishes", ""]);
});

test("finding by sender, country and fish", () => {
  const land = (c: string) => ({ MW: "Malawi", TZ: "Tanzania" } as any)[c] || "";
  assert.deepEqual(["christy malawi", "two", "nyasa", "", "peru"].map((q) => matching(rows, q, land).length), [1, 1, 1, 5, 0]);
});

test("the pages as published: no place of a threatened fish, and the front page's numbers are those of the pages", () => {
  for (const c of read("ichthyologists").people) {
    const p: Author = read(`ichthyologist-${c.id}`);
    assert.deepEqual([c.species, c.gone, c.types], [p.species.length, p.gone.length, p.species.filter((s) => s.t).length], c.id);
    assert.ok(p.bio && p.sources.length && (p.species.some((s) => s.t) || p.note), `${c.id}: a page with little on it says why`);
    for (const t of p.species.flatMap((s) => s.t || [])) assert.ok(!t.x || !(t.p || t.g || t.n));
    assert.ok(p.after.every((x) => x.note));
    assert.equal(new Set(p.species.map((s) => s.s)).size, p.species.length);
    assert.ok(groupsOf(p).every((g) => decodeURIComponent(g.url.split("label=")[1] || "").length <= 60));
  }
});

test("a page says what animals it is about", () => {
  assert.deepEqual([animals().all, animals(["frogs"]).one, animals(["fishes", "crayfishes", "frogs"]).all, animals(["mussels", "crayfishes"]).one], ["freshwater fishes", "poison frog", "freshwater fishes, crayfishes and poison frogs", "species"]);
});
