// 2027-01-01: the animals of our maps that are no fishes, in one list. Before, a dozen files each had a list of their own, and a
// group that one of them lacked was counted and described as a fish there. A new group of other animals is one entry here, and a
// `theme` other than "Fishes" in data-pipeline/datasets/<map>.json, which the Python scripts read (animal_groups.py).
// Pure; unit-tested in tests/animals.test.mts, which compares the two.

export interface AnimalKind {
  id: string; // the group in LIFE_GROUPS (riverlife.ts)
  maps: string[];
  families: string[]; // for a species without its map: a watch list, a genus page
  words: RegExp; // what a hint may say: a family, an order, a word
  one: string;
  many: string;
  links: "" | "Amphibia" | "Reptilia" | "Mammalia"; // which reference pages fit (explore.ts speciesLinks)
  lands: "sealife" | "santos" | "mdd"; // which published list says by country where it is native (nativity.ts)
}

export const OTHER_ANIMALS: AnimalKind[] = [
  { id: "crayfish", maps: ["crayfish"], families: ["Astacidae", "Cambaridae", "Cambaroididae", "Parastacidae"], words: /crayfish|astacid|cambarid|cambaroid|parastacid|malacostraca|decapoda/i, one: "crayfish", many: "crayfish", links: "", lands: "sealife" },
  { id: "mussel", maps: ["unionida"], families: ["Unionidae", "Margaritiferidae", "Hyriidae", "Mycetopodidae", "Iridinidae", "Etheriidae"], words: /unionid|margaritiferid|hyriid|mycetopodid|iridinid|etheriid|mussel|bivalvia/i, one: "mussel", many: "mussels", links: "", lands: "sealife" },
  { id: "shrimp", maps: ["atyidae"], families: ["Atyidae"], words: /atyid|shrimp/i, one: "shrimp", many: "shrimp", links: "", lands: "sealife" },
  { id: "frog", maps: ["dendrobatidae"], families: ["Dendrobatidae", "Aromobatidae"], words: /dendrobat|aromobat|frog|amphibia/i, one: "frog", many: "frogs", links: "Amphibia", lands: "santos" },
  { id: "croc", maps: ["crocodilians"], families: ["Crocodylidae", "Alligatoridae", "Gavialidae"], words: /crocodylia|crocodylid|crocodilian|alligatorid|gavialid|reptilia/i, one: "crocodilian", many: "crocodilians", links: "Reptilia", lands: "sealife" },
  { id: "mammal", maps: ["freshwater-mammals"], families: ["Iniidae", "Platanistidae", "Lipotidae", "Delphinidae", "Trichechidae", "Mustelidae", "Ornithorhynchidae", "Muridae", "Caviidae", "Echimyidae", "Myocastoridae", "Castoridae", "Cricetidae", "Hippopotamidae", "Talpidae", "Potamogalidae", "Tenrecidae"],
    words: /mammal|iniidae|platanist|lipotid|delphinid|trichechid|mustelid|ornithorhynch|\bmuridae|caviidae|echimyid|myocastor|castorid|cricetid|hippopotam|talpid|potamogal|tenrecid/i, one: "mammal", many: "mammals", links: "Mammalia", lands: "mdd" },
];

const BY_ID = new Map(OTHER_ANIMALS.map((a) => [a.id, a]));
const OF_MAP = new Map(OTHER_ANIMALS.flatMap((a) => a.maps.map((m) => [m, a] as const)));
const OF_FAMILY = new Map(OTHER_ANIMALS.flatMap((a) => a.families.map((f) => [f, a] as const)));

/** Groups of LIFE_GROUPS that are no fishes. */
export const NOT_FISH_GROUPS = new Set(BY_ID.keys());
/** Maps of animals that are no fishes. */
export const NOT_FISH_MAPS = new Set(OF_MAP.keys());

export const animalOfGroup = (id: string): AnimalKind | null => BY_ID.get(id) || null;
/** The other animal of a map, or else of a family; null for a fish. */
export const otherAnimal = (map: unknown, family: unknown = ""): AnimalKind | null => OF_MAP.get(String(map ?? "")) || OF_FAMILY.get(String(family ?? "")) || null;

/** "3 mussels", "1 crayfish" for the groups that have any, in the order of the list. */
export const othersCounted = (n: (group: string) => number): string[] => OTHER_ANIMALS.flatMap((a) => (n(a.id) ? [`${n(a.id).toLocaleString("en-US")} ${n(a.id) === 1 ? a.one : a.many}`] : []));
