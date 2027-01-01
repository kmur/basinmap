// 2026-12-31: everyday names of animals that none of our maps covers. They are names, not misspellings: "Redfish" is no slip for
// Reedfish. The search makes no spelling guess for them and says what they are. Kept short: names that people type into a fish
// site. A name that one of our maps has as well is found there first (explore.ts searchTaxa); this list is asked only after.
// Unit-tested in tests/outside.test.mts.

/** name -> [species or group, what it is]. Names without accents, in lower case, as normalizeAlias leaves them. */
export const OUTSIDE: Record<string, [string, string]> = {
  "redfish": ["Sciaenops ocellatus", "the red drum, a fish of the sea and of river mouths; ocean perches (Sebastes) are called so too"], "red drum": ["Sciaenops ocellatus", "a fish of the sea and of river mouths"],
  "clownfish": ["Amphiprion", "anemonefishes of coral reefs"], "clown fish": ["Amphiprion", "anemonefishes of coral reefs"], "anemonefish": ["Amphiprion", "fishes of coral reefs"], "nemo": ["Amphiprion ocellaris", "an anemonefish of coral reefs"],
  "cod": ["Gadus morhua", "a fish of the sea"], "atlantic cod": ["Gadus morhua", "a fish of the sea"], "haddock": ["Melanogrammus aeglefinus", "a fish of the sea"], "halibut": ["Hippoglossus", "flatfishes of the sea"],
  "tuna": ["Thunnus", "fishes of the open sea"], "bluefin tuna": ["Thunnus thynnus", "a fish of the open sea"], "mackerel": ["Scomber", "fishes of the open sea"], "swordfish": ["Xiphias gladius", "a fish of the open sea"],
  "red snapper": ["Lutjanus campechanus", "a fish of the sea"], "grouper": ["Epinephelus", "and its relatives, fishes of the sea"], "mahi mahi": ["Coryphaena hippurus", "a fish of the open sea"], "monkfish": ["Lophius", "anglerfishes of the sea"],
  "lionfish": ["Pterois", "fishes of coral reefs"], "blue tang": ["Paracanthurus hepatus", "a fish of coral reefs"], "mandarinfish": ["Synchiropus splendidus", "a fish of coral reefs"], "great white shark": ["Carcharodon carcharias", "a shark of the sea"], "coelacanth": ["Latimeria", "fishes of the deep sea"],
  "axolotl": ["Ambystoma mexicanum", "a salamander"], "hellbender": ["Cryptobranchus alleganiensis", "a salamander"], "mudpuppy": ["Necturus", "salamanders"], "bullfrog": ["Lithobates catesbeianus", "a frog; our frogs are the poison frogs only"], "african clawed frog": ["Xenopus laevis", "a frog; our frogs are the poison frogs only"],
  "ghost shrimp": ["Palaemon paludosus", "a freshwater shrimp of another family than those on our shrimp map"], "giant river prawn": ["Macrobrachium rosenbergii", "a river prawn of another family than the shrimp on our map"], "river prawn": ["Macrobrachium", "river prawns, of another family than the shrimp on our map"],
  "zebra mussel": ["Dreissena polymorpha", "a mussel of another family than those on our mussel map"], "quagga mussel": ["Dreissena bugensis", "a mussel of another family than those on our mussel map"], "asian clam": ["Corbicula fluminea", "a clam of another family than the mussels on our map"],
  "golden mussel": ["Limnoperna fortunei", "a mussel of another family than those on our mussel map"], "mystery snail": ["Pomacea", "freshwater snails"], "nerite snail": ["Neritidae", "a family of snails"], "ramshorn snail": ["Planorbidae", "a family of freshwater snails"],
  "seal": ["Phocidae", "mammals of the sea and of a few lakes; our map of freshwater mammals leaves seals out"], "sea otter": ["Enhydra lutris", "a mammal of the sea"], "mink": ["Neogale vison", "a mammal that hunts along water; our map of freshwater mammals holds 33 chosen species, without it"], "water vole": ["Arvicola", "voles; our map of freshwater mammals holds 33 chosen species, without them"],
};

const norm = (q: string) => String(q || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z]+/g, " ").trim();
export const outside = (q: string): [string, string] | null => (Object.hasOwn(OUTSIDE, norm(q)) ? OUTSIDE[norm(q)] : null);
