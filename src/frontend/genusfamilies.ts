// 2026-12-31: families that a map's own species list leaves blank. A map built from one genus or family (sculpins, puffers, sharks)
// lost the family's name on the way, so "Cottidae" could not be searched and Cottus gobio had no family. Genus by genus from the
// Catalogue of Life XR of 2026-10-16, the names the maps use; Pao is the puffer, not the plant of the same name. A family in the map's own list
// always wins. data-pipeline/genera.py reads this file too. Freshwater mussels that the Catalogue has without a family stay so.
export const FAMILY_GENERA: Record<string, string> = {
  Atherinidae: "Atherina Leptatherina",
  Atherinomoridae: "Alepidomus Teramulus",
  Alligatoridae: "Alligator Caiman Melanosuchus Paleosuchus",
  Belonidae: "Belonion Potamorrhaphis Pseudotylosurus Xenentodon",
  Carcharhinidae: "Carcharhinus Glyphis",
  Channidae: "Channa",
  Cichlidae: "Oreochromis",
  Cottidae: "Cottus Leptocottus Mesocottus Myoxocephalus Rheopresbe Trachidermus",
  Crocodylidae: "Crocodylus Mecistops Osteolaemus",
  Cynoglossidae: "Cynoglossus",
  Cyprinidae: "Cyprinus",
  Dasyatidae: "Fluvitrygon Fontitrygon Hemitrygon Makararaja Urogymnus",
  Engraulidae: "Amazonsprattus Anchovia Anchoviella Coilia Jurengraulis Lycengraulis Lycothrissa Pterengraulis Setipinna Thryssa",
  Gavialidae: "Gavialis Tomistoma",
  Lepidosirenidae: "Lepidosiren",
  Lotidae: "Lota",
  Neoceratodontidae: "Neoceratodus",
  Pleuronectidae: "Platichthys",
  Poeciliidae: "Gambusia",
  Pristigasteridae: "Ilisha Pellona Pristigaster",
  Protopteridae: "Protopterus",
  Rhombosoleidae: "Rhombosolea",
  Sciaenidae: "Aplodinotus Boesemania Pachypops Pachyurus Petilipinnis Plagioscion",
  Soleidae: "Achiroides Brachirus Dagetichthys Leptachirus Synaptura Synclidopus",
  Syngnathidae: "Enneacampus Hippichthys Microphis Pseudophallus Syngnathus",
  // freshwater mammals, chosen species by species (2027-01-01)
  Iniidae: "Inia",
  Platanistidae: "Platanista",
  Delphinidae: "Sotalia",
  Lipotidae: "Lipotes",
  Trichechidae: "Trichechus",
  Mustelidae: "Aonyx Hydrictis Lontra Lutra Lutrogale Pteronura",
  Ornithorhynchidae: "Ornithorhynchus",
  Muridae: "Hydromys",
  Caviidae: "Hydrochoerus",
  Echimyidae: "Myocastor",
  Castoridae: "Castor",
  Cricetidae: "Ondatra",
  Hippopotamidae: "Choeropsis Hippopotamus",
  Talpidae: "Desmana Galemys",
  Potamogalidae: "Micropotamogale Potamogale",
  Tetraodontidae: "Auriglobus Carinotetraodon Dichotomyctere Leiodon Pao Sphoeroides Tetraodon",
};
const OF = new Map(Object.entries(FAMILY_GENERA).flatMap(([family, genera]) => genera.split(" ").map((g) => [g, family] as [string, string])));

/** The family of a genus whose map does not say it; "" for any other. */
export const familyOfGenus = (genus: string): string => OF.get(genus) || "";

/** Writes the missing families into a map's species list. */
export function fillFamilies(index: any): void {
  for (const r of index && Array.isArray(index.species) ? index.species : []) {
    if (r && !r.family && typeof r.name === "string") r.family = familyOfGenus(r.genus || r.name.split(" ")[0]);
  }
}
