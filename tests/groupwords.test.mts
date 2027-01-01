// 2027-01-01: everyday names of groups, in several languages, lead to the group and not to a species that happens to sound alike.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { groupItems, plainWord, WORLD_WORDS } from "../src/frontend/groupwords.ts";
import { groupsNamed } from "../src/frontend/groupplace.ts";

const dir = new URL("../data-pipeline/datasets/", import.meta.url);
const datasets = readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(new URL(f, dir), "utf8")));
const src = { datasets, indexes: [], search: () => [] } as any;
const first = (q: string) => groupItems(q, datasets)[0];

test("piranha in every spelling is the group of piranhas and pacus", () => {
  for (const q of ["piraña", "pirana", "piranha", "piranhas", "Pirañas", "пиранья", "ピラニア"]) {
    const g = first(q);
    assert.equal(g?.label, "Piranhas and pacus", q);
    assert.match(String((g.act as any).url), /dataset=characiformes/);
    assert.match(String((g.act as any).url), /Serrasalmidae/);
  }
  assert.match(first("piraña").detail, /“piraña” in Spanish/);
  assert.doesNotMatch(first("piranha").detail, / in /);
});

test("each word of another language leads to a group we have", () => {
  const wrong = [...WORLD_WORDS].filter(([, w]) => !groupsNamed(w[0].english, src, 2).length).map(([k, w]) => `${k}=${w[0].english}`);
  assert.deepEqual(wrong, []);
});

test("no word stands for two different groups", () => {
  const two = [...WORLD_WORDS].filter(([, w]) => new Set(w.map((x) => x.english)).size > 1).map(([k, w]) => `${k}=${w.map((x) => x.english)}`);
  assert.deepEqual(two, []);
});

test("a species, a place or half a word is no group", () => {
  for (const q of ["Salmo trutta", "Gatun", "Xolotlán", "pir", "pirarucu", "Tanganyika", ""]) assert.equal(groupItems(q, datasets).length, 0, q);
});

test("accents fall, other scripts stay whole", () => {
  assert.equal(plainWord("Störe"), "store");
  assert.equal(plainWord("Peixe-balão"), "peixe balao");
  assert.equal(plainWord("пиранья"), "пиранья");
});
