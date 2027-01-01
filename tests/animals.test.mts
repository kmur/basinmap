// The one list of animals that are no fishes (animals.ts) against the maps' definitions and the Python side's families.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { NOT_FISH_GROUPS, NOT_FISH_MAPS, OTHER_ANIMALS, otherAnimal, othersCounted } from "../src/frontend/animals.ts";
import { LIFE_GROUPS, GROUP_ABOUT, groupOf, notFishWords, standingOf } from "../src/frontend/riverlife.ts";
import { animalOf } from "../src/frontend/terms.ts";

const at = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("every map whose theme is no fishes is in the list, and no other", () => {
  const maps = readdirSync(new URL("../data-pipeline/datasets", import.meta.url)).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(at(`data-pipeline/datasets/${f}`)));
  const other = maps.filter((d) => !["Fishes", "Invasive species", "Regional", "Other"].includes(d.theme || "Fishes")).map((d) => d.id);
  assert.deepEqual([...NOT_FISH_MAPS].sort(), other.sort());
});

test("the same families on both sides, each group with a name and a text", () => {
  const py = at("data-pipeline/animal_groups.py").split("NOT_FISH_FAMILIES = ")[1];
  for (const a of OTHER_ANIMALS) {
    for (const f of a.families.filter((x) => !["Hyriidae", "Mycetopodidae", "Iridinidae", "Etheriidae", "Dendrobatidae", "Aromobatidae"].includes(x))) assert.ok(py.includes(`"${f}"`), f);
    assert.ok(LIFE_GROUPS.some((g) => g.id === a.id) && GROUP_ABOUT[a.id], a.id);
    for (const f of a.families) assert.ok(a.words.test(f), f);
  }
});

test("a mammal is never counted or called a fish", () => {
  assert.equal(groupOf("freshwater-mammals", "Mustelidae"), "mammal");
  assert.equal(groupOf("invasive-watch", "Echimyidae"), "mammal");
  assert.ok(NOT_FISH_GROUPS.has("mammal"));
  assert.equal(animalOf("freshwater-mammals").one, "mammal");
  assert.equal(animalOf("Hippopotamidae").many, "mammals");
  assert.equal(animalOf("cichlidae", "Cichlidae").one, "fish");
  assert.equal(animalOf("atyidae", "Decapoda").one, "shrimp");
  assert.equal(otherAnimal("cyprinidae", "Cyprinidae"), null);
  assert.deepEqual(othersCounted((g) => (g === "mammal" ? 2 : g === "crayfish" ? 1 : 0)), ["1 crayfish", "2 mammals"]);
  assert.equal(notFishWords([{ group: "mammal", standing: "wild" }, { group: "mussel", standing: "wild" }] as any), "mussels and mammals");
});

test("mammals that people moved, and those that nobody did", () => {
  const sp = (scientificName: string, count = 50, family = "") => ({ scientificName, taxonKey: "X", family, count, map: "freshwater-mammals" });
  const stand = (n: string, basin: string, lands: string[], pfaf: string, count = 50) => standingOf(sp(n, count), basin, lands, [], "", pfaf);
  assert.equal(stand("Myocastor coypus", "7060000000", ["US"], "7320").standing, "introduced");
  assert.match(stand("Myocastor coypus", "7060000000", ["US"], "7320").checked, /Mammal Diversity Database/);
  assert.equal(stand("Castor canadensis", "6060000000", ["AR"], "6600").standing, "introduced"); // Tierra del Fuego
  assert.equal(stand("Castor canadensis", "7060000000", ["US"], "7320").standing, "wild");
  assert.equal(stand("Hippopotamus amphibius", "7060000000", ["US"], "774150", 132).standing, "doubtful"); // a zoo's samples
  assert.equal(stand("Hippopotamus amphibius", "6060000000", ["CO"], "6100", 40).standing, "introduced"); // Colombia
  assert.equal(stand("Castor fiber", "2060000000", ["GB"], "233026").standing, "wild"); // brought back to Britain
  assert.equal(stand("Lontra provocax", "7060000000", ["US"], "7421", 74).standing, "doubtful");
  assert.equal(stand("Ornithorhynchus anatinus", "5060000000", ["AU"], "5640").standing, "wild");
});
