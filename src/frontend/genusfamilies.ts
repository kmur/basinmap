// 2026-12-31: families that a map's own species list leaves blank. A map built from one genus or family (sculpins, puffers, sharks)
// lost the family's name on the way, so "Cottidae" could not be searched and Cottus gobio had no family. Genus by genus from the
// Catalogue of Life XR of 2026-10-16, the names the maps use; Pao is the puffer, not the plant of the same name. A family in the map's own list
// always wins. data-pipeline/genera.py reads this file too. The Catalogue gives most freshwater
// mussels no family: theirs is MolluscaBase's (data-pipeline/mollusca_ids.py, 2027-01-02).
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
  Unionidae: "Actinonaias Acudonta Aculamprotula Acuticosta Alasmidonta Alasminota Amblema Amuranodonta Anemina Anodonta Anodontoides Arcidens Arotonaias Assamnaia Atlanticoncha Balwantia Barynaias Beringiana Bineurus Brachyanodon Brazzaea Buldowskia Cambarunio Caudiculatus Chamberlainia Coelatura Cosmopseudodon Cristaria Ctenodesma Cuneopsis Cyclonaias Cyprogenia Cyrtonaias Delphinonaias Diaurora Discomya Disconaias Dromus Ellipsaria Elliptio Elliptoideus Ensidens Epioblasma Eurynia Friersonia Fusconaia Glebula Globunio Gonidea Grandidieria Guiunio Hamiota Harmandia Hemistena Huizhou Hyriopsis Indochinella Indonaia Indopseudodon Inversidens Inversiunio Isannaia Koreosolenaia Lamellidens Lamprotula Lampsilis Lanceolaria Lannanaia Lasmigona Leaunio Leguminaia Lemiox Lens Leoparreysia Lepidodesma Ligodonta Ligumia Medionidus Megalonaias Mesonaias Microcondylaea Micronaias Moncetia Namkongnaia Nephritica Nephronaias Nitia Nodularia Nyassunio Nyeinchanconcha Obliquaria Obovalis Obovaria Ortmanniana Pachynaias Paetulunio Parreysia Parvasolenaia Parvaspina Pegias Physunio Pilsbryoconcha Platynaias Plectomerus Plethobasus Pletholophus Pleurobema Pleuronaia Popenaias Potamilus Potomida Pressidens Prisodontopsis Prolasmidonta Pronodularia Propotomida Protunio Pseudanodonta Pseudoacuticosta Pseudobaphia Pseudobovaria Pseudocuneopsis Pseudodon Pseudodontoideus Pseudodontopsis Pseudoon Pseudopostolata Pseudoscabies Pseudospatha Psoronaias Psorula Pterosyna Ptychobranchus Ptychorhynchus Pustulosa Pyganodon Quadrula Radiatula Rectidens Reginaia Rhombuniopsis Sagittunio Scabiellus Scabies Schepmania Schistodesmus Simpsonaias Simpsonella Sinanodonta Sinohyriopsis Sinosolenaia Solenaia Songkhlanaia Sphenonaias Strophitus Sulcularia Sundadontina Tchangsinaia Thaiconcha Theliderma Tongchuania Toxolasma Trapezidens Trapezoideus Truncilla Unio Uniomerus Unionetta Utterbackia Utterbackiana Venustaconcha Villosa Yaukthwa",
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
