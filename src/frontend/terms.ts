// 2026-12-31: what to call the animals of a map or a species: fish, frogs, crocodilians, shrimp, crayfish or mussels. Every sentence that speaks of
// "the fish" on a page that can also show the others asks here. Pure; unit-tested in tests/outside.test.mts.
export interface Animal { one: string; many: string }
const FISH: Animal = { one: "fish", many: "fishes" };
const OTHERS: [RegExp, Animal][] = [
  [/dendrobat|aromobat|frog|amphibia/i, { one: "frog", many: "frogs" }],
  [/crocodylia|crocodylid|crocodilian|alligatorid|gavialid|reptilia/i, { one: "crocodilian", many: "crocodilians" }],
  [/atyid|shrimp/i, { one: "shrimp", many: "shrimp" }],
  [/crayfish|astacid|cambarid|cambaroid|parastacid|malacostraca|decapoda/i, { one: "crayfish", many: "crayfish" }],
  [/unionid|margaritiferid|hyriid|mycetopodid|iridinid|etheriid|mussel|bivalvia/i, { one: "mussel", many: "mussels" }],
];
/** `hints`: the map's id, the family, the group: whatever is known. */
export function animalOf(...hints: unknown[]): Animal {
  const text = hints.map((h) => String(h ?? "")).join(" ");
  return OTHERS.find(([re]) => re.test(text))?.[1] || FISH;
}
