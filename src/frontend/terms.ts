// 2026-12-31: what to call the animals of a map or a species: fish, frogs, crocodilians, mammals and so on. Every sentence that speaks of
// "the fish" on a page that can also show the others asks here; the list is animals.ts. Pure; unit-tested in tests/outside.test.mts.
import { OTHER_ANIMALS } from "./animals.ts";
export interface Animal { one: string; many: string }
const FISH: Animal = { one: "fish", many: "fishes" };
const FROG_FIRST = ["frog", "croc", "shrimp", "mussel", "mammal", "crayfish"].map((id) => OTHER_ANIMALS.find((a) => a.id === id)!); // Decapoda covers shrimp too: last
/** `hints`: the map's id, the family, the group: whatever is known. */
export function animalOf(...hints: unknown[]): Animal {
  const text = hints.map((h) => String(h ?? "")).join(" ");
  const a = FROG_FIRST.find((x) => x.words.test(text));
  return a ? { one: a.one, many: a.many } : FISH;
}
