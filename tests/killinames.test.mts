import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { firstBefore, lookUp, todayOf, type Doc } from "../src/frontend/killinames.ts";

const doc: Doc = JSON.parse(readFileSync(new URL("../src/frontend/data/killi-names.json", import.meta.url), "utf-8"));
const now = (typed: string) => lookUp(doc.species, typed).map((x) => x.row.s);

test("an old name leads to today's, whatever its ending or genus", () => {
  assert.deepEqual(now("Fundulus gardneri"), ["Fundulopanchax gardneri"]);
  assert.deepEqual(now("Aph. gardneri"), ["Fundulopanchax gardneri"]);
  assert.deepEqual(now("Roloffia bertholdi"), ["Scriptaphyosemion bertholdi"]);
  assert.deepEqual(now("Roloffia occidentalis"), ["Callopanchax occidentalis"]);
  assert.deepEqual(now("Aphyosemion guineense"), ["Archiaphyosemion guineense"]);
  assert.deepEqual(now("Cynolebias bellottii"), ["Austrolebias bellottii"]);
  assert.deepEqual(now("Rivulus hartii"), ["Anablepsoides hartii"]);
  assert.ok(now("gularis").includes("Fundulopanchax gularis"));
  assert.ok(now("Roloffia").length > 15);
  assert.deepEqual([now("xy"), now("Salmo trutta")], [[], []]);
});

test("where the species of an old genus are today", () => {
  const r = todayOf(doc.species, "Roloffia");
  assert.equal(r[0].genus, "Scriptaphyosemion");
  assert.ok(["Callopanchax", "Nimbapanchax", "Archiaphyosemion"].every((g) => r.some((x) => x.genus === g)));
  assert.ok(todayOf(doc.species, "Aphyosemion").some((x) => x.genus === "Fundulopanchax" && x.species.length > 20));
});

test("before 1924 most were described as Haplochilus", () => {
  const b = firstBefore(doc.species, 1924);
  assert.equal(b.genera[0][0], "Haplochilus");
  assert.ok(b.known > 80 && b.known < 130);
});

test("every row and chapter is whole", () => {
  for (const s of doc.species) {
    assert.equal(s.g[s.g.length - 1], s.s.split(" ")[0], s.s);
    if (s.f) assert.ok(s.f.split(" ").length >= 2 && doc.genera[s.f.split(" ")[0]] <= s.y, `${s.s}: ${s.f}`);
  }
  for (const c of doc.chapters) assert.ok(c.sources.length && c.genera.every((g) => todayOf(doc.species, g).length > 3), c.id);
  assert.ok(!/aka\.org|American Killifish/i.test(JSON.stringify(doc)));
});
