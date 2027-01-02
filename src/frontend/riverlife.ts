// 2026-12-24: everything recorded in one river basin, over every map at once: the species list of the basin card and of
// the river page (river.ts). Pure functions, unit-tested in tests/riverlife.test.mts. Three jobs:
//  1. join the maps' lists (a species on two maps counts once) and sort them into groups people know;
//  2. say where each species stands before anything is counted: wild, introduced, maybe introduced, doubtful;
//  3. join a renamed species' two names, so that a new name does not read as one fish lost and another arrived.
import { counted } from "./count.ts"; // 2027-01-02
import { NOT_FISH_GROUPS, OTHER_ANIMALS, otherAnimal } from "./animals.ts";
import { LIFE_SKIP } from "./globalsearch.ts";
import { introducedRecords } from "./establishment.ts";
import { OLD_NAMES } from "./oldnames.ts";
import { SAME_FISH } from "./samefish.ts";
import { BY_COUNTRY, LISTS, saidOf, type Said } from "./nativity.ts";
import { recordedAgain } from "./recordquality.ts";

import type { FishTraits } from "./traits.ts";

export interface LifeGroup { id: string; name: string; one: string; }

/** Groups in plain words, in the order shown. */
export const LIFE_GROUPS: LifeGroup[] = [
  { id: "bass", name: "Sunfishes and basses", one: "sunfish or bass" },
  { id: "perch", name: "Perches and darters", one: "perch or darter" },
  { id: "salmon", name: "Salmon, trout and smelts", one: "salmon, trout or smelt" },
  { id: "pike", name: "Pikes and mudminnows", one: "pike or mudminnow" },
  { id: "catfish", name: "Catfishes", one: "catfish" },
  { id: "carp", name: "Carps and minnows", one: "carp or minnow" },
  { id: "sucker", name: "Suckers", one: "sucker" },
  { id: "loach", name: "Loaches", one: "loach" },
  { id: "characin", name: "Tetras, piranhas and relatives", one: "tetra or relative" },
  { id: "knifefish", name: "Knifefishes", one: "knifefish" },
  { id: "cichlid", name: "Cichlids", one: "cichlid" },
  { id: "killi", name: "Killifishes and livebearers", one: "killifish or livebearer" },
  { id: "labyrinth", name: "Gouramis and snakeheads", one: "gourami or snakehead" },
  { id: "rainbow", name: "Rainbowfishes and silversides", one: "rainbowfish or silverside" },
  { id: "stickleback", name: "Sticklebacks", one: "stickleback" },
  { id: "sculpin", name: "Sculpins", one: "sculpin" },
  { id: "goby", name: "Gobies and sleepers", one: "goby or sleeper" },
  { id: "shad", name: "Shads, herrings and anchovies", one: "shad, herring or anchovy" },
  { id: "eel", name: "Eels", one: "eel" },
  { id: "galaxiid", name: "Galaxiids", one: "galaxiid" },
  { id: "ancient", name: "Sturgeons, gars and other old lineages", one: "sturgeon, gar or relative" },
  { id: "lamprey", name: "Lampreys", one: "lamprey" },
  { id: "ray", name: "River rays, sharks and sawfishes", one: "river ray, shark or sawfish" },
  { id: "otherfish", name: "Other fishes", one: "fish" },
  { id: "crayfish", name: "Crayfish", one: "crayfish" },
  { id: "mussel", name: "Freshwater mussels", one: "mussel" },
  { id: "shrimp", name: "Freshwater shrimp", one: "shrimp" },
  { id: "frog", name: "Frogs", one: "frog" },
  { id: "croc", name: "Crocodilians", one: "crocodilian" },
  { id: "mammal", name: "Freshwater mammals", one: "freshwater mammal" },
];
/** One line per group for people who do not know fishes. */
export const GROUP_ABOUT: Record<string, string> = {
  bass: "Deep-bodied, spiny-finned hunters. Males guard the nest. Native to North America, and widely stocked elsewhere for angling. The temperate basses, such as the striped bass, look alike and are listed with them.",
  perch: "Perches and pikeperches are hunters of open water. Darters are their finger-long North American cousins that live on the bottom of clean, stony streams. Australia's cods and river perches are listed here too.",
  salmon: "Cold-water fishes that need cool, well-oxygenated water. Many hatch in rivers, grow up at sea and return to spawn.",
  pike: "Ambush hunters that wait in weeds, and the small mudminnows, which can breathe air in swamps.",
  catfish: "Whiskered, scaleless or armored fishes, most of them active at night and living near the bottom.",
  carp: "The largest family group of freshwater fishes: minnows, barbs, danios, carps. No teeth in the jaws; they grind food in the throat.",
  sucker: "Bottom feeders with a downward, sucking mouth, nearly all of them North American. Many run upstream to spawn in spring.",
  loach: "Slender, whiskered bottom fishes of Europe and Asia, many in fast streams.",
  characin: "Tetras, piranhas and their kin, from South America and Africa. Most have a small extra fin before the tail.",
  knifefish: "South American fishes that sense and signal with weak electric fields. The electric eel is one of them.",
  cichlid: "Caring parents and quick to form new species, above all in Africa's great lakes and tropical America.",
  killi: "Small surface fishes. Killifishes lay eggs, some of which survive a dry season in the mud; guppies and mosquitofish give birth.",
  labyrinth: "Fishes of warm, still water that can breathe air: gouramis, bettas and the larger, hunting snakeheads.",
  rainbow: "Small, shining, schooling fishes: rainbowfishes and hardyheads of Australia and New Guinea, silversides of the Americas.",
  stickleback: "Small fishes with spines on the back. The male builds a nest and guards it.",
  sculpin: "Big-headed fishes that sit on the bottom of cold, clean streams, hidden among stones.",
  goby: "Small bottom fishes, many of them moving between river and sea. Sleepers, gudgeons of Australia and mudskippers belong here. Some travel in ships' ballast water.",
  shad: "Silvery schooling fishes. Many live at sea and come up rivers in spring to spawn, unless a dam stops them.",
  eel: "Long, snake-like fishes. True eels grow up in rivers and swim to the ocean to spawn; spiny and swamp eels stay in fresh water.",
  galaxiid: "Scaleless southern fishes of cool streams in Australia, New Zealand, South America and South Africa.",
  ancient: "Fishes whose lines go back to the dinosaurs: sturgeons, paddlefishes, gars, bowfins, bichirs, arowanas and mooneyes.",
  lamprey: "Jawless fishes with a round, toothed mouth. Young ones live for years buried in river mud, filtering food.",
  ray: "Stingrays of South American rivers, whose line left the sea millions of years ago, and of the great rivers of Asia and West Africa; sawfishes; and sharks that swim far inland, above all the bull shark. They bear live young.",
  otherfish: "Fishes of small families that fit no other group here.",
  crayfish: "Freshwater relatives of the lobster. The southeastern United States has more kinds than anywhere else, and a few of them have been carried to other continents.",
  mussel: "Animals that filter the water for decades. Their young must ride on a fish's gills, so a lost fish can mean a lost mussel.",
  shrimp: "Small shrimp of one family, the Atyidae, that graze on algae or filter the water with fans on their claws. Many kinds send their young down to the sea; others never leave one lake or cave. River prawns belong to another family and are not counted.",
  frog: "Poison frogs of Central and South America, which breed in small waters.",
  croc: "Crocodiles, alligators, caimans and gharials. They are native to the warm rivers, swamps and coasts of the Americas, Africa, Asia and Australia, lay eggs on land and guard the nest.",
  mammal: "River dolphins, manatees, otters, beavers, the platypus, hippos and other mammals tied to fresh water. Only 33 kinds are on our map. Many also live on banks, in marshes or on the coast, so a record is not proof of a home in the water. Seals, sea otters and mammals that only come to drink are not counted.",
};
/** 2027-01-01: the group in general, and first what is true of it here: on the Rhine's page the text on crocodilians read as if they
 *  lived there, for the two records of one released alligator. `here`: the group's species in this river. */
export function groupAbout(id: string, here: { standing: Standing }[]): string {
  const about = GROUP_ABOUT[id] || "", many = here.length !== 1;
  if (!about || !here.length || here.some((s) => s.standing === "wild" || s.standing === "maybe")) return about;
  const all = (x: Standing) => here.every((s) => s.standing === x);
  const said = all("introduced") ? `Not native here: people brought ${many ? "all of those" : "the one"} recorded in this river.`
    : all("sea") ? `${many ? "Those recorded here live" : "The one recorded here lives"} in the sea.`
    : all("doubtful") ? `No sign that they live here: ${many ? "the records are" : "the record is"} uncertain and not counted.`
    : "None of those recorded here is known to be native to this river.";
  return `${said} In general: ${about}`;
}

const GROUP_BY_ID = new Map(LIFE_GROUPS.map((g) => [g.id, g]));

export function groupName(id: string): string {
  return GROUP_BY_ID.get(id)?.name || "Other";
}

const GROUP_OF_MAP: Record<string, string> = {
  default: "killi", "ancient-fishes": "ancient", burbot: "otherfish", cyprinidae: "carp", siluriformes: "catfish", characiformes: "characin",
  cichlidae: "cichlid", anguillidae: "eel", galaxiidae: "galaxiid", "gouramis-snakeheads": "labyrinth",
  terapontidae: "otherfish", gobionidae: "carp", gymnotiformes: "knifefish", petromyzontiformes: "lamprey", latidae: "otherfish",
  gonorynchiformes: "otherfish", hiodontiformes: "ancient", atherinopsidae: "rainbow", percidae: "perch", esociformes: "pike",
  melanotaeniidae: "rainbow", salmonidae: "salmon", eleotridae: "goby", osmeridae: "salmon", cobitidae: "loach",
  gasterosteidae: "stickleback", nemacheilidae: "loach", catostomidae: "sucker", centrarchidae: "bass", synbranchiformes: "eel",
  moronidae: "bass", percichthyidae: "perch", tincidae: "carp", percopsiformes: "otherfish", shads: "shad", sculpins: "sculpin", gobies: "goby",
  potamotrygonidae: "ray", "freshwater-drum": "otherfish",
  "hillstream-loaches": "loach", lungfishes: "ancient", pufferfishes: "otherfish", ricefishes: "otherfish", glassfishes: "otherfish",
  "blue-eyes": "rainbow", "pygmy-sunfishes": "bass", retropinnidae: "salmon",
  pipefishes: "otherfish", mullets: "otherfish", "river-croakers": "otherfish", "snooks-tarpons": "otherfish", leaffishes: "otherfish",
  "river-soles": "otherfish", "river-flounders": "otherfish", "river-anchovies": "shad", hardyheads: "rainbow", noodlefishes: "salmon",
  "mountain-carps": "carp", "river-sharks": "ray",
};

/** Families, for the watch list, whose species belong to many groups. */
const GROUP_OF_FAMILY: Record<string, string> = {
  Cyprinidae: "carp", Leuciscidae: "carp", Xenocyprididae: "carp", Gobionidae: "carp", Tincidae: "carp", Acheilognathidae: "carp",
  Cichlidae: "cichlid", Channidae: "labyrinth", Osphronemidae: "labyrinth", Poeciliidae: "killi", Fundulidae: "killi", Centrarchidae: "bass", Moronidae: "bass",
  Percidae: "perch", Gobiidae: "goby", Oxudercidae: "goby", Eleotridae: "goby", Odontobutidae: "goby", Salmonidae: "salmon", Ictaluridae: "catfish", Clariidae: "catfish", Loricariidae: "catfish",
  Siluridae: "catfish", Cottidae: "sculpin", Clupeidae: "shad", Alosidae: "shad", Dorosomatidae: "shad", Potamotrygonidae: "ray", Sciaenidae: "otherfish", Esocidae: "pike", Cobitidae: "loach", Synbranchidae: "eel", Anguillidae: "eel", Serrasalmidae: "characin", Characidae: "characin",
  Gasterosteidae: "stickleback", Lepisosteidae: "ancient", Latidae: "otherfish", Atherinopsidae: "rainbow", Catostomidae: "sucker",
};

export function groupOf(mapId: string, family: string): string {
  return otherAnimal(mapId)?.id || GROUP_OF_MAP[mapId] || GROUP_OF_FAMILY[family] || otherAnimal("", family)?.id || "otherfish";
}

/** Maps that repeat other maps' species: a test copy; the watch list is used for species no other map has. */
export { LIFE_SKIP };

// --- where a species stands ------------------------------------------------------------------------------

export type Standing = "wild" | "introduced" | "maybe" | "sea" | "doubtful";
export const STANDINGS: { id: Standing; name: string; about: string }[] = [
  { id: "wild", name: "Native", about: "Documented or presumed native: the label of each species says which." },
  { id: "introduced", name: "Introduced", about: "People brought it. Documented: a published list, or most publishers who say anything about it here, say so. Presumed: sources have it as native only elsewhere, and none names this river." },
  { id: "maybe", name: "Possibly introduced", about: "The sources disagree, or it is on the national list of introduced species (GRIIS) and nothing says whether it was brought to this river. It can be native in one river and introduced in the next." },
  { id: "sea", name: "Sea fish", about: "Lives in the sea and comes at most into the tidal part of a river: the Catalogue of Life gives it no fresh water. Not counted among the river's species." },
  { id: "doubtful", name: "Uncertain record", about: "Not counted. Known here only from records far from the rest of the species' range, such as an aquarium animal, a mislabeled jar or a mistyped coordinate; or with a few records in a river whose published list does not name it; or a fossil or a hybrid." },
];

/** 2026-12-26: what a reader sees. "Wild" stood both for species a list calls native and for species nobody has labelled; the
 *  two are now apart. "native": a published source names it native in this river. "presumed": nothing says people brought
 *  it, or only a list by country has it as native. Filters take these, and "wild" for both (older links have it). */
export type StandingLabel = Exclude<Standing, "wild"> | "native" | "presumed";
export type StandingChoice = Standing | StandingLabel;
export const NATIVE_LABELS: { id: "native" | "presumed"; name: string; about: string }[] = [
  { id: "native", name: "Documented native", about: "A published source calls it native to this river, or to the larger river or region it belongs to (a list may take the whole Amazon as one). Click the species to see which." },
  { id: "presumed", name: "Presumed native", about: "No published source for this river. Nothing we have says people brought it, or only a list by country calls it native. A lack of evidence, not proof." },
];
export const labelId = (s: { standing: Standing; checked: string }): StandingLabel => (s.standing !== "wild" ? s.standing : s.checked && !s.checked.endsWith(BY_COUNTRY) ? "native" : "presumed");
/** Whether an introduction is documented: by a list that names it here (not one that only has it as native elsewhere), or by the publishers of the records here. */
export const introducedBySource = (s: { standing: Standing; checked: string; why: string }): boolean => s.standing === "introduced" && Boolean((s.checked && !/native only to other parts|native range elsewhere/.test(s.checked)) || / records here say it was introduced/.test(s.why));
/** The words for one species, as on its badge and in the downloaded tables. */
export function labelName(s: { standing: Standing; checked: string; why: string }): string {
  const id = labelId(s);
  if (id === "introduced") return introducedBySource(s) ? "Documented introduced" : "Presumed introduced";
  return NATIVE_LABELS.find((x) => x.id === id)?.name || STANDINGS.find((x) => x.id === id)!.name;
}
export const labelAbout = (id: StandingChoice): string => NATIVE_LABELS.find((x) => x.id === id)?.about || STANDINGS.find((x) => x.id === id)!.about;
/** Does a species pass a filter? "wild": native, documented or presumed. */
export const isLabel = (s: { standing: Standing; checked: string }, choice: StandingChoice): boolean => s.standing === choice || labelId(s) === choice;

/** The disclaimer on what is native and what is not (the owner asked for it, 2026-12-24). The short form stands by the
 *  labels and in the downloaded table; the long one opens beneath it on the river page. */
export const NATIVE_SHORT = "“Native” and “introduced” are our best estimates. “Documented” means that a published source says so for this river or the larger river or region it belongs to; “presumed” means that we have none. No expert has reviewed the labels, and they are not an official statement.";
export const NATIVE_LONG: [string, string][] = [
  ["How we decide.", "For fishes we look first in two published lists: the native ranges of North American fishes by watershed (U.S. Geological Survey, 2022) and the native and introduced fishes of 3,119 river basins of the world (Tedesco and others, 2017). Mussels of the United States and Europe, and the best-known crayfishes of the United States, have lists of their own. Some rivers also have an entry of our own, written from a published work. Where none of these covers a species, a list by country (FishBase) helps where every country here agrees, and then simple rules decide: what the publishers of the records say, the national lists of introduced species (GRIIS), where else the species is recorded, and our own list. For mammals the list by country is the Mammal Diversity Database."],
  ["What has been checked.", "Click a species: its story names the published source, or says that there is none. The downloaded table has the same in the column “checked against”. A source that ends in “by country” is weaker: a fish native to Brazil need not be native to this river. Most native crayfishes and shrimp, the frogs, the crocodilians, the mammals, and the mussels of the southern continents have no source for the river yet. No ichthyologist has reviewed our own list yet."],
  ["The lists have limits too.", "A mussel counts as native where it has been recorded in its region of the country, and nobody has checked every one of those records. The world list takes each river as one, so “native to the Mississippi” does not say where in it. All lists contain mistakes, and experts disagree about some species. Where our own list and the world list contradict each other, we say “possibly introduced”."],
  ["“Presumed native” is no proof.", "It covers species that nobody has labeled, and those that only a list by country calls native. Native fish are stocked too, so even a documented native can be there because people put it there."],
  ["The totals depend on it.", "The numbers of native, introduced and threatened species on this page change when a label is corrected."],
  ["Please do not rely on it alone", "to stock, move or remove fish, to follow fishing rules, or for a permit, legal or conservation decision. Ask the fisheries or wildlife agency for the river, or use a published regional work."],
];

/** How many of the species counted here have a published source for their standing: for this river, of all, and only for the country. */
export const checkedOf = (rows: LifeSpecies[]): [number, number, number] => { const all = rows.filter(counts); const land = all.filter((s) => s.checked.endsWith(BY_COUNTRY)).length; return [all.filter((s) => s.checked).length - land, all.length, land]; };

/** Where well-known travellers are native, by the first digit of a HydroBASINS ID (1 Africa, 2 Europe and the Middle
 *  East, 3 Siberia, 4 Asia, 5 Australasia and the islands, 6 South America, 7 North America, 8 its Arctic, 9 Greenland).
 *  Only species whose native continents are not in dispute. */
const NATIVE_REGIONS: Record<string, string> = {
  "Cyprinus carpio": "234", "Cyprinus rubrofuscus": "34", "Carassius auratus": "34", "Carassius gibelio": "234", "Ctenopharyngodon idella": "34", "Hypophthalmichthys molitrix": "34",
  "Hypophthalmichthys nobilis": "34", "Mylopharyngodon piceus": "34", "Pseudorasbora parva": "34", "Tinca tinca": "234", "Scardinius erythrophthalmus": "234", "Leuciscus idus": "234",
  "Channa argus": "34", "Channa marulius": "4", "Channa striata": "45", "Channa micropeltes": "45", "Channa maculata": "4", "Misgurnus anguillicaudatus": "34", "Clarias batrachus": "45", "Anguilla bengalensis": "145", "Esox reichertii": "34", "Silurus soldatovi": "34", "Synodontis clarias": "1", "Pseudotropheus interruptus": "1", "Acipenser baerii": "3",
  "Clarias gariepinus": "12", "Oreochromis niloticus": "12", "Oreochromis mossambicus": "1", "Oreochromis aureus": "12", "Oreochromis urolepis": "1", "Coptodon zillii": "12", "Coptodon rendalli": "1", "Sarotherodon melanotheron": "1",
  "Lates niloticus": "1", "Salmo trutta": "1234", "Oncorhynchus mykiss": "378", "Oncorhynchus tshawytscha": "378", "Oncorhynchus kisutch": "378", "Salvelinus fontinalis": "78",
  "Micropterus salmoides": "7", "Micropterus nigricans": "7", "Micropterus dolomieu": "7", "Micropterus punctulatus": "7", "Lepomis macrochirus": "7", "Lepomis gibbosus": "7", "Lepomis cyanellus": "7", "Lepomis auritus": "7", "Lepomis microlophus": "7",
  "Ambloplites rupestris": "7", "Pomoxis nigromaculatus": "7", "Ictalurus punctatus": "7", "Ictalurus furcatus": "7", "Ameiurus melas": "7", "Ameiurus nebulosus": "7", "Ameiurus natalis": "7", "Pylodictis olivaris": "7",
  "Gambusia holbrooki": "7", "Gambusia affinis": "7", "Pimephales promelas": "78", "Umbra pygmaea": "7", "Poecilia latipinna": "7", "Poecilia reticulata": "6", "Poecilia sphenops": "67", "Xiphophorus hellerii": "7", "Xiphophorus maculatus": "7", "Xiphophorus variatus": "7",
  "Astronotus ocellatus": "6", "Cichla ocellaris": "6", "Cichla temensis": "6", "Cichla monoculus": "6", "Parachromis managuensis": "7", "Amatitlania nigrofasciata": "7", "Pterygoplichthys pardalis": "6", "Pterygoplichthys disjunctivus": "6", "Pterygoplichthys multiradiatus": "6", "Hypostomus plecostomus": "6",
  "Piaractus brachypomus": "6", "Colossoma macropomum": "6", "Pygocentrus nattereri": "6", "Paracheirodon innesi": "6", "Paracheirodon axelrodi": "6", "Danio rerio": "4", "Trichopodus trichopterus": "45", "Trichopodus pectoralis": "45", "Macropodus opercularis": "4", "Betta splendens": "4", "Osphronemus goramy": "45",
  "Monopterus albus": "45", "Silurus glanis": "24", "Sander lucioperca": "234", "Perca fluviatilis": "234", "Gymnocephalus cernua": "234", "Neogobius melanostomus": "2", "Perccottus glenii": "4", "Tridentiger barbatus": "34", "Rhinogobius duospilus": "4", "Rhinogobius similis": "45", "Rhinogobius brunneus": "45", "Butis koilomatodon": "145", "Proterorhinus semilunaris": "2", "Proterorhinus marmoratus": "2", "Acanthogobius flavimanus": "34", "Tridentiger bifasciatus": "34", "Tridentiger trigonocephalus": "34", "Rutilus rutilus": "234", "Esox lucius": "23478",
  "Procambarus clarkii": "7", "Procambarus virginalis": "7", "Faxonius limosus": "7", "Faxonius virilis": "7", "Faxonius rusticus": "7", "Faxonius immunis": "7", "Pacifastacus leniusculus": "7", "Cherax destructor": "5", "Cherax quadricarinatus": "5", "Pontastacus leptodactylus": "234", "Astacus astacus": "2",
  // the cherry shrimp: U.S. Fish and Wildlife Service 2025 (risk screening); crocodilians: ranges of the IUCN Crocodile Specialist Group
  "Neocaridina davidi": "34",
  // mammals that people moved: Mammal Diversity Database 2.5 (countries where native). Others are in BEYOND, where a far record is a zoo animal or a mistake
  "Myocastor coypus": "6", "Castor canadensis": "78", "Ondatra zibethicus": "78", "Desmana moschata": "2",
  "Alligator mississippiensis": "7", "Alligator sinensis": "4", "Caiman crocodilus": "67", "Caiman latirostris": "6", "Caiman yacare": "6", "Melanosuchus niger": "6", "Paleosuchus palpebrosus": "6", "Paleosuchus trigonatus": "6", "Crocodylus acutus": "67", "Crocodylus intermedius": "6", "Crocodylus johnstoni": "5", "Crocodylus moreletii": "7", "Crocodylus niloticus": "12", "Crocodylus suchus": "12", "Crocodylus novaeguineae": "5", "Crocodylus halli": "5", "Crocodylus palustris": "24", "Crocodylus porosus": "45", "Crocodylus mindorensis": "45", "Crocodylus siamensis": "45", "Crocodylus rhombifer": "7", "Mecistops cataphractus": "1", "Mecistops leptorhynchus": "1", "Osteolaemus osborni": "1", "Gavialis gangeticus": "4",
  "Sinanodonta woodiana": "34", "Anguilla anguilla": "123", "Anguilla rostrata": "6789", "Anguilla japonica": "345",
};

/** Fishes and crayfish of eastern North America with no native place west of the Rocky Mountains. */
const EASTERN = ["Micropterus dolomieu", "Micropterus salmoides", "Micropterus nigricans", "Micropterus punctulatus", "Lepomis macrochirus", "Lepomis gibbosus", "Lepomis cyanellus", "Lepomis microlophus", "Lepomis gulosus", "Pomoxis nigromaculatus", "Pomoxis annularis",
  "Ambloplites rupestris", "Ameiurus melas", "Ameiurus nebulosus", "Ameiurus natalis", "Ameiurus catus", "Ictalurus punctatus", "Ictalurus furcatus", "Pylodictis olivaris", "Perca flavescens", "Sander vitreus", "Morone saxatilis", "Morone chrysops", "Notemigonus crysoleucas", "Pimephales promelas", "Salvelinus fontinalis", "Gambusia affinis", "Procambarus clarkii", "Faxonius virilis", "Faxonius rusticus"];

/** What is known of one river system, by the start of its Pfafstetter code, where the maps' records leave it open or get
 *  it wrong. Add a line only with a published source. */
const BOLOTOV = "Bolotov and others 2020, doi 10.1038/s41598-020-59867-7";
const EASTERN_MUSSELS = ["Anodonta anatina", "Unio pictorum", "Unio tumidus"], EUROPES_MUSSELS = [...EASTERN_MUSSELS, "Anodonta cygnea", "Pseudanodonta complanata", "Unio crassus"];
const LOCAL: { at: string; standing: Standing; names: string[]; why: string; checked?: string }[] = [
  ...["61", "63", "64", "65", "66", "67"].map((at) => ({ at, standing: "doubtful" as Standing, names: ["Sotalia fluviatilis"],
    why: "The tucuxi lives in the Amazon alone. Records from the coast, Lake Maracaibo and the Orinoco are the Guiana dolphin (Sotalia guianensis) under its old name.", checked: "IUCN Red List assessment 2020" })),
  // 2027-01-02: one country's checklist (GRIIS, Peru) against records in all the lowlands of the continent: no source on it was open to us
  ...["62", "63", "64"].map((at) => ({ at, standing: "wild" as Standing, names: ["Anodontites trapesialis"], why: "Its records lie across South America, from the Amazon to the Paraná. Only the national checklist of Peru (GRIIS) has it as introduced, somewhere in that country." })),
  // its records there name a village on the Tapajós in Brazil, 1,500 km away: the coordinates are mistyped (GBIF marks them)
  { at: "6640", standing: "doubtful", names: ["Astyanax argyrimarginatus"], why: "The labels of these records name Vila Cuiú-Cuiú in Brazil, far away in the lowlands. Their coordinates are a mistake." },
  // the mussels of Russia, by its great rivers: Don, Dnieper, Neva, Ural, Volga; Northern Dvina, Pechora, Onega; Ob, Yenisei, Lena; Amur
  ...["223", "225", "243", "282", "283"].map((at) => ({ at, standing: "wild" as Standing, names: EUROPES_MUSSELS, why: "Native to the rivers of eastern Europe that flow to the Baltic, Black, Azov and Caspian Seas.", checked: BOLOTOV })),
  { at: "7", standing: "doubtful", names: ["Unio nanus"], why: "A mussel of Europe. American records under this name are most likely old labels." },
  // where the river list and FishBase differ, or only FishBase speaks (countries, read 2026-12-25)
  // the Danube: small fishes of the karst, whose water crosses under the divide
  ...["226", "227"].flatMap((at) => [
    { at, standing: "introduced" as Standing, names: ["Aulopyge huegelii"], why: "Native to karst rivers of the Adriatic; brought to Šator Lake, whose water goes to the Una.", checked: "Tutman and others 2026, doi 10.5852/ejt.2026.1042.3201" },
    { at, standing: "maybe" as Standing, names: ["Phoxinellus alepidotus"], why: "Brought to Šator Lake, whose water goes to the Una. It may be native to Glamočko polje, a karst field whose water goes partly to the Una and partly to the Adriatic.", checked: "Palandačić and others 2024, doi 10.1002/ece3.70648" },
    { at, standing: "maybe" as Standing, names: ["Squalius tenellus"], why: "Native to karst fields on the Adriatic side, close to the divide. We found no source that says how it came to the Una's side, or whether it is only the map's border." },
    { at, standing: "wild" as Standing, names: ["Telestes fontinalis"], why: "Native to Krbavsko polje, a karst field whose water goes underground to the Una.", checked: "Acta Zoologica Academiae Scientiarum Hungaricae 2016, doi 10.17109/AZH.62.2.191.2016" },
    { at, standing: "wild" as Standing, names: ["Telestes karsticus", "Telestes polylepis"], why: "Native to small karst streams of the Dobra and Mrežnica, which go to the Kupa.", checked: "Bogutskaya and others 2012, doi 10.3897/zookeys.180.2127" },
    { at, standing: "doubtful" as Standing, names: ["Salmo taleri"], why: "Known only from the Zeta in Montenegro, on the Adriatic side.", checked: "FishBase 2025, by country" },
    { at, standing: "introduced" as Standing, names: ["Coregonus peled"], why: "Native to northern Russia; stocked in the countries of the Danube.", checked: "FishBase 2025, by country" },
    { at, standing: "doubtful" as Standing, names: ["Phoxinus septimaniae"], why: "A minnow of southern France.", checked: "FishBase 2025, by country" }]),
  { at: "2", standing: "doubtful", names: ["Salvelinus malma"], why: "A char of the North Pacific. Records in Europe are most likely the chars of the Alps and the north under an old name.", checked: "FishBase 2025, by country" },
  { at: "132", standing: "introduced", names: ["Oreochromis mortimeri"], why: "Native to the middle Zambezi; brought to the Congo.", checked: "FishBase 2025, by country" },
  { at: "132", standing: "doubtful", names: ["Labeo worthingtoni"], why: "A fish of Lake Malawi, not of the Congo.", checked: "FishBase 2025, by country" },
  { at: "261", standing: "wild", names: EASTERN_MUSSELS, why: "Native to the rivers of northern Russia that flow to the Arctic Ocean.", checked: BOLOTOV },
  ...["312", "322", "342"].map((at) => ({ at, standing: "wild" as Standing, names: ["Anodonta anatina"], why: "Native eastwards to the Lena.", checked: BOLOTOV })),
  { at: "422", standing: "wild", names: ["Cristaria plicata", "Nodularia douglasiae", "Buldowskia shadini", "Lanceolaria grayii", "Middendorffinaia mongolica", "Sinanodonta schrenkii", "Amuranodonta kijaensis"], why: "Native to the Amur.", checked: BOLOTOV },
  { at: "422", standing: "introduced", names: ["Unio pictorum", "Unio tumidus"], why: "Brought from Europe; lives in Lake Kenon on the upper Amur.", checked: BOLOTOV },
  // 2026-12-26: fishes of river mouths that people also moved within the same country, so that the national list says nothing
  // about their own coasts. FishBase's notes on each country (read 2026-12-26) say where they are at home and where not.
  ...["261", "252"].map((at) => ({ at, standing: "wild" as Standing, names: ["Platichthys flesus"], why: "Native to the White and Barents Seas, from which it enters the rivers.", checked: "FishBase 2025, by country" })),
  { at: "423", standing: "wild", names: ["Planiliza haematocheilus"], why: "Native to the coast from Peter the Great Bay to the mouth of the Amur; enters the rivers there.", checked: "FishBase 2025, by country" },
  ...["222", "223", "224"].map((at) => ({ at, standing: "introduced" as Standing, names: ["Planiliza haematocheilus"], why: "Native to the Far East; brought to the Sea of Azov in the 1960s, and from there in the Black Sea.", checked: "FishBase 2025, by country" })),
  ...["222", "223", "224", "22601", "22602", "22604", "22605"].map((at) => ({ at, standing: "wild" as Standing, names: ["Syngnathus abaster"], why: "Native to the coasts of the Black Sea and the Sea of Azov. People moved it to rivers inland.", checked: "FishBase 2025, by country" })),
  ...["222", "224", "28297", "28299", "2845"].map((at) => ({ at, standing: "wild" as Standing, names: ["Clupeonella cultriventris"], why: "Native to the Black, Azov and Caspian Seas and the river mouths there. It spread up the Volga and Kama through reservoirs.", checked: "FishBase 2025, by country" })),
  ...["444", "2935"].map((at) => ({ at, standing: "wild" as Standing, names: ["Mugil cephalus"], why: "Native to this coast. Fry are also brought in for fish farms.", checked: "FishBase 2025, by country" })),
  ...["211", "213", "221"].map((at) => ({ at, standing: "wild" as Standing, names: ["Atherina boyeri"], why: "Native to the coasts of the Mediterranean and the Black Sea. People moved it to lakes inland.", checked: "FishBase 2025, by country" })),
  ...["73255", "73256", "73257", "73259", "7327", "7329", "7410", "7421", "7430", "7513", "7515", "7517", "7519"].map((at) => ({ at, standing: "wild" as Standing, names: ["Fundulus grandis"], why: "Native to the coasts of Florida and the Gulf of Mexico; first described from Indianola, Texas. People moved it to salty rivers inland.", checked: "FishBase 2025, by country" })),
  ...["73255", "73256", "73257", "73259", "7327", "7329", "7410", "7421", "7430", "7513", "7515", "7517", "7519"].map((at) => ({ at, standing: "wild" as Standing, names: ["Poecilia latipinna"], why: "Native to the coasts of Florida and the Gulf of Mexico; first described from Lake Pontchartrain, Louisiana. People moved it to the western United States.", checked: "FishBase 2025, by country" })),
  ...["621", "623", "625"].map((at) => ({ at, standing: "wild" as Standing, names: ["Plagioscion squamosissimus"], why: "Native to the Amazon and the Tocantins, whose mouths join here. It was stocked in rivers further east and south.", checked: "FishBase 2025, by country" })),
  // Delaware to James, so the Potomac too. USGS Nonindigenous Aquatic Species profiles; Smithsonian NEMESIS (rusty
  // crayfish); Waraniak and others 2024 (flathead catfish)
  { at: "731", standing: "introduced", names: ["Ictalurus furcatus", "Pylodictis olivaris", "Ambloplites rupestris", "Micropterus dolomieu", "Faxonius virilis", "Faxonius rusticus", "Oncorhynchus mykiss", "Oncorhynchus clarkii"],
    why: "Native west of the Appalachians and brought to the rivers of the Chesapeake and Delaware (USGS).", checked: "U.S. Geological Survey, Nonindigenous Aquatic Species profiles" },
  { at: "731", standing: "maybe", names: ["Sander vitreus", "Lepomis megalotis", "Lepomis microlophus"], why: "Experts disagree: most hold it was brought to these rivers, some that it is native (USGS).", checked: "U.S. Geological Survey, Nonindigenous Aquatic Species profiles" },
  { at: "731", standing: "wild", names: ["Salvelinus fontinalis"], why: "Native to the cold streams here, and also stocked." },
  // shads: Smithsonian NEMESIS (American shad, threadfin shad); US Fish and Wildlife Service, Ecological Risk Screening
  // Summaries for the alewife and the blueback herring (2025)
  ...["726", "731", "7321", "7322", "7323", "7324", "73251", "73252", "73253", "73254", "73255", "73256"].map((at) => ({ at, standing: "wild" as Standing, names: ["Alosa sapidissima", "Alosa pseudoharengus", "Alosa aestivalis", "Alosa mediocris"], why: "Native to the rivers of the Atlantic coast; also stocked, some of it to bring runs back.", checked: "Smithsonian NEMESIS; U.S. Fish and Wildlife Service risk screenings" })),
  // Smithsonian NEMESIS: in the Hudson since 1989, through the canals; now in the Delaware and Susquehanna too
  { at: "731", standing: "introduced", names: ["Aplodinotus grunniens"], why: "Native west of the Appalachians; it reached the Hudson through the canals in the 1980s, and other rivers since.", checked: "Smithsonian NEMESIS" },
  ...["731", "7321", "7322", "7323", "7324", "73251", "73252", "73253", "73254"].map((at) => ({ at, standing: "introduced" as Standing, names: ["Dorosoma petenense"], why: "Native to the Mississippi and the Gulf coast; brought here in the 1950s as food for game fish.", checked: "Smithsonian NEMESIS" })),
  ...["=725", "7253", "72551", "72552", "72553", "72554", "725551", "725552", "725553", "725554"].map((at) => ({ at, standing: "maybe" as Standing, names: ["Alosa pseudoharengus"], why: "Native near the sea. Experts disagree about Lake Ontario; it reached the lakes above Niagara Falls through the Welland Canal.", checked: "U.S. Fish and Wildlife Service risk screenings" })),
  ...["=725", "7251", "7252", "7253"].map((at) => ({ at, standing: "wild" as Standing, names: ["Alosa sapidissima"], why: "Native to the Saint Lawrence below the lakes.", checked: "Smithsonian NEMESIS; U.S. Fish and Wildlife Service risk screenings" })),
  ...["=725", "7253"].map((at) => ({ at, standing: "introduced" as Standing, names: ["Alosa aestivalis"], why: "Native to the Atlantic coast from Nova Scotia south; it came to Lake Champlain and Lake Ontario through canals.", checked: "U.S. Fish and Wildlife Service risk screenings" })),
  ...["=742", "7421", "7422", "7423", "741", "743", "751", "752"].map((at) => ({ at, standing: "wild" as Standing, names: ["Dorosoma petenense", "Dorosoma cepedianum"], why: "Native here, and also stocked as food for game fish." })),
  // NEMESIS: unclear in Mobile Bay and Apalachicola Bay
  ...["=732", "73257", "73258", "73259", "7326", "7327", "7328", "7329"].map((at) => ({ at, standing: "maybe" as Standing, names: ["Dorosoma petenense"], why: "Native to the Gulf coast west of here. Experts are unsure whether it was always here or was brought in the early 1900s.", checked: "Smithsonian NEMESIS" })),
  { at: "725", standing: "introduced", names: ["Dorosoma petenense"], why: "Native to the Mississippi and the Gulf coast; first seen in the Great Lakes in recent years.", checked: "Smithsonian NEMESIS" },
  { at: "725", standing: "maybe", names: ["Alosa chrysochloris"], why: "Native to the Mississippi; seen in the Great Lakes only in recent decades (US Fish and Wildlife Service).", checked: "U.S. Fish and Wildlife Service risk screenings" },
  // fishesofaustralia.net.au (Museums Victoria); Australian Faunal Directory for the crayfish
  { at: "56238", standing: "introduced", names: ["Cherax quadricarinatus"], why: "Native to the rivers from the Daly east to Cape York; brought to the Ord.", checked: "Australian Faunal Directory" },
  ...["562", "5632", "5634"].map((at) => ({ at, standing: "wild" as Standing, names: ["Lates calcarifer", "Amniataba percoides"], why: "Native to the rivers of northern Australia, and also stocked or moved to others.", checked: "Fishes of Australia, Museums Victoria" })),
  { at: "562", standing: "wild", names: ["Cherax quadricarinatus"], why: "Native to the rivers from the Daly east to Cape York, and brought to others.", checked: "Australian Faunal Directory" },
  { at: "562", standing: "maybe", names: ["Percalates novemaculeatus"], why: "Native to the east coast, from the Mary River in Queensland to Victoria. We do not know why so many records stand here: stocked fish, or wrong places." },
  { at: "562", standing: "doubtful", names: ["Cherax tenuimanus"], why: "Lives only in the Margaret River, in the southwest of Western Australia." },
  ...["561", "562"].map((at) => ({ at, standing: "wild" as Standing, names: ["Oxyeleotris lineolata"], why: "Native to the rivers of northern Australia, and moved to others." })),
  { at: "2", standing: "doubtful", names: ["Awaous commersoni"], why: "A goby of Madagascar and its neighboring islands. The records here carry wrong coordinates, most likely." },
  { at: "731", standing: "doubtful", names: ["Cottus immaculatus"], why: "Known otherwise only from the Ozarks. Here it is most likely another sculpin under the wrong name." },
  // Nolte and others 2005, Frontiers in Zoology, doi 10.1186/1742-9994-2-11
  ...["=232", "2326"].map((at) => ({ at, standing: "maybe" as Standing, names: ["Cottus perifretum"], why: "Native to some streams that join the lower Rhine; since the 1990s a form that spread through canals has filled the main river.", checked: "Nolte and others 2005, doi 10.1186/1742-9994-2-11" })),
  // Hong Kong: Table 1 of Chan and others 2023, without those that are native elsewhere in southern China
  { at: "4363", standing: "introduced", names: ["Atractosteus spatula", "Lepisosteus oculatus", "Osteoglossum bicirrhosum", "Scleropages formosus", "Chitala chitala", "Chitala ornata", "Gyrinocheilus aymonieri", "Barbonymus schwanenfeldii", "Cirrhinus mrigala", "Dawkinsia denisonii", "Dawkinsia filamentosa", "Labeo rohita", "Puntigrus tetrazona", "Puntius titteya", "Colossoma macropomum", "Piaractus brachypomus", "Clarias gariepinus", "Malapterurus electricus", "Synodontis eupterus", "Oxyeleotris marmorata", "Osphronemus goramy", "Channa micropeltes", "Parambassis ranga", "Pseudambassis ranga", "Amphilophus citrinellus", "Amphilophus labiatus", "Astronotus ocellatus", "Cichla monoculus", "Cichla temensis", "Coptodon zillii", "Geophagus brasiliensis", "Hemichromis camerounensis", "Hemichromis fasciatus", "Hemichromis guttatus", "Rubricatochromis guttatus", "Herichthys cyanoguttatus", "Heros efasciatus", "Heterotilapia buttikoferi", "Heterotilapia buettikoferi", "Mesonauta festivus", "Oreochromis aureus", "Oreochromis mossambicus", "Oreochromis niloticus", "Parachromis managuensis", "Pelmatolapia mariae", "Vieja bifasciata", "Vieja fenestrata", "Vieja melanurus", "Vieja melanura", "Vieja zonata", "Melanotaenia trifasciata", "Aplocheilus lineatus", "Gambusia affinis", "Poecilia reticulata", "Poecilia wingei", "Poecilia sphenops", "Xiphophorus hellerii", "Xiphophorus maculatus", "Xiphophorus variatus", "Xenentodon cancila"], why: "Brought to Hong Kong by people, many of them as aquarium or food fish.", checked: "Chan and others 2023, Raffles Bulletin of Zoology 71, doi 10.26107/RBZ-2023-0012" },
  // Singapore's reservoirs and the south of Johor. Azul peacock bass: one fish in the survey, 91 photographed by 67 people since 2017
  { at: "444055", standing: "introduced", names: ["Cichla piquiti", "Cichla kelberi", "Cichla orinocensis", "Cichla temensis"], why: "Native to South America. A survey of Singapore's reservoirs from 2014 to 2016 found it, and anglers are thought to have brought peacock basses. The survey does not say whether each kind breeds there, and they are easily mistaken for each other.", checked: "Kwik and others 2020, doi 10.1080/14634988.2020.1778308" },
  // Ponto-Caspian gobies: reviewed in Reviews in Fish Biology and Fisheries 2023, doi 10.1007/s11160-023-09801-7
  ...["232", "242"].map((at) => ({ at, standing: "introduced" as Standing, names: ["Neogobius melanostomus", "Neogobius fluviatilis", "Ponticola kessleri", "Babka gymnotrachelus", "Proterorhinus semilunaris", "Proterorhinus marmoratus", "Knipowitschia caucasica"], why: "Native to the rivers of the Black and Caspian Seas; it came through canals and in ships' ballast water.", checked: "Reviews in Fish Biology and Fisheries 2023, doi 10.1007/s11160-023-09801-7" })),
  ...["216", "241", "243", "244"].map((at) => ({ at, standing: "introduced" as Standing, names: ["Neogobius melanostomus"], why: "Native to the rivers of the Black and Caspian Seas; ships brought it to the Baltic and the rivers of western Europe.", checked: "Reviews in Fish Biology and Fisheries 2023, doi 10.1007/s11160-023-09801-7" })),
  // the Danube: native upstream limits and first records from Knowledge and Management of Aquatic Ecosystems 2013,
  // doi 10.1051/kmae/2013051. The tubenose goby's limit is disputed: Journal of Vertebrate Biology, doi 10.25225/jvb.21042
  ...["2274", "2275", "2276", "2277", "2278", "2279"].map((at) => ({ at, standing: "introduced" as Standing, names: ["Neogobius melanostomus", "Neogobius fluviatilis", "Ponticola kessleri", "Babka gymnotrachelus"], why: "Native to the Danube below the Iron Gates; it came up the river, most likely with ships.", checked: "Knowledge and Management of Aquatic Ecosystems 2013, doi 10.1051/kmae/2013051" })),
  { at: "=227", standing: "maybe", names: ["Neogobius melanostomus"], why: "Native to the Danube below the Iron Gates; above them it came up the river, most likely with ships.", checked: "Knowledge and Management of Aquatic Ecosystems 2013, doi 10.1051/kmae/2013051" },
  { at: "22799", standing: "introduced", names: ["Proterorhinus semilunaris"], why: "Native to the Danube up to about Vienna; in Bavaria since 1985.", checked: "Journal of Vertebrate Biology 2021, doi 10.25225/jvb.21042" },
  { at: "2279", standing: "maybe", names: ["Proterorhinus semilunaris"], why: "Experts disagree about how far up the Danube it is native.", checked: "Journal of Vertebrate Biology 2021, doi 10.25225/jvb.21042" },
  { at: "=642", standing: "wild", names: ["Potamotrygon motoro", "Potamotrygon falkneri", "Potamotrygon amandae"], why: "Native to the Paraná and Paraguay below the old Sete Quedas falls; above them it is a newcomer, since the Itaipu dam drowned them in 1982.", checked: "redalyc.org/pdf/1991/199114289023.pdf (2007)" },
  ...["6421", "6422", "6423", "6424", "64251"].map((at) => ({ at, standing: "wild" as Standing, names: ["Potamotrygon motoro", "Potamotrygon falkneri", "Potamotrygon amandae"], why: "Native here. It reached the upper Paraná only after a dam drowned the falls between.", checked: "redalyc.org/pdf/1991/199114289023.pdf (2007)" })),
  // the Paraná above Itaipu: www.redalyc.org/pdf/1991/199114289023.pdf (2007)
  ...["64254", "64255", "64256", "64257", "64258", "64259", "6426", "6427", "6428", "6429"].map((at) => ({ at, standing: "introduced" as Standing, names: ["Potamotrygon motoro", "Potamotrygon falkneri", "Potamotrygon amandae"], why: "Native below the old Sete Quedas falls; it came up the Paraná when the Itaipu dam drowned them in 1982.", checked: "redalyc.org/pdf/1991/199114289023.pdf (2007)" })),
  // the Ohio with the Tennessee: Page and Burr, Peterson Field Guide to Freshwater Fishes; USGS profiles for the trout
  { at: "7426", standing: "wild", names: ["Micropterus dolomieu", "Micropterus salmoides", "Micropterus nigricans", "Micropterus punctulatus", "Lepomis macrochirus", "Lepomis cyanellus", "Ambloplites rupestris", "Ictalurus punctatus", "Salvelinus fontinalis"], why: "Native to the Ohio system, and also stocked." },
  // "=742": the whole Mississippi. Its fishes are native in most of it and stocked in the west; publishers that report
  // only stocked fish would otherwise decide. To be checked against Page and Burr 2011
  ...["=742", "7421", "7422", "7423", "74241", "74243", "74244", "7425", "7427", "7428", "74291"].map((at) => ({ at, standing: "wild" as Standing, names: ["Micropterus salmoides", "Micropterus nigricans", "Lepomis macrochirus", "Lepomis cyanellus", "Ictalurus punctatus", "Pylodictis olivaris", "Pomoxis annularis", "Pomoxis nigromaculatus"], why: "Native to the Mississippi system, and also stocked." })),
  ...["=742", "7421", "7422", "7423", "7424", "7425", "7427"].map((at) => ({ at, standing: "wild" as Standing, names: ["Gambusia affinis"], why: "Native to the lower Mississippi system, and brought to many other rivers." })),
  ...["=742", "7428"].map((at) => ({ at, standing: "wild" as Standing, names: ["Micropterus dolomieu", "Salvelinus fontinalis", "Ambloplites rupestris", "Perca flavescens", "Sander vitreus", "Esox lucius"], why: "Native to the upper Mississippi, and also stocked." })),
  ...["74242", "74245", "74246", "74247", "74248", "74292", "74293", "74295", "74296", "74297"].map((at) => ({ at, standing: "wild" as Standing, names: ["Ictalurus punctatus", "Lepomis cyanellus"], why: "Native to the rivers of the Great Plains, and also stocked." })),
  { at: "74298", standing: "wild", names: ["Ictalurus punctatus"], why: "Native to the Yellowstone, and also stocked." },
  { at: "=725", standing: "wild", names: ["Lepomis cyanellus"], why: "Native to the lower Great Lakes, and also stocked." },
  { at: "=725", standing: "introduced", names: ["Morone americana"], why: "Native only near the sea; it reached the Great Lakes through the canals." },
  { at: "725", standing: "wild", names: ["Coregonus clupeaformis", "Micropterus dolomieu", "Micropterus salmoides", "Micropterus nigricans", "Lepomis macrochirus", "Ictalurus punctatus", "Salvelinus fontinalis", "Ambloplites rupestris", "Perca flavescens", "Sander vitreus", "Esox lucius", "Lepomis gibbosus", "Ameiurus nebulosus", "Ameiurus melas", "Pomoxis nigromaculatus"], why: "Native to the Great Lakes and Saint Lawrence, and also stocked." },
  ...["7255", "7256", "7257", "7258"].map((at) => ({ at, standing: "wild" as Standing, names: ["Lepomis cyanellus"], why: "Native to the lower Great Lakes, and also stocked." })),
  { at: "234", standing: "wild", names: ["Salmo salar", "Salmo trutta"], why: "Native here, and also stocked." },
  // to be checked against Berg, Freshwater Fishes of the USSR
  { at: "422", standing: "wild", names: ["Oncorhynchus keta", "Oncorhynchus gorbuscha", "Silurus asotus", "Rhodeus sericeus", "Channa argus", "Ctenopharyngodon idella", "Hypophthalmichthys molitrix", "Squalidus chankaensis", "Gnathopogon strigatus", "Misgurnus nikolskyi"], why: "Native to the Amur, and brought to other rivers." },
  { at: "=725", standing: "wild", names: ["Osmerus mordax", "Petromyzon marinus"], why: "Native near the sea; in the lakes above Niagara Falls it is an invader." },
  { at: "=725", standing: "introduced", names: ["Faxonius rusticus"], why: "Native at most to western Lake Erie; carried to the other lakes, often as fishing bait." },
  ...["17297", "17298", "17299"].map((at) => ({ at, standing: "introduced" as Standing, names: ["Lates niloticus", "Oreochromis niloticus", "Coptodon zillii"], why: "Native farther down the Nile; brought to Lake Victoria in the 1950s." })),
  // to be checked against Witte and others 2009, The Nile. Above the Murchison Falls (1729) these were introduced to some lakes
  ...["=172", "1729"].map((at) => ({ at, standing: "wild" as Standing, names: ["Astatoreochromis alluaudi", "Oreochromis esculentus", "Rastrineobola argentea"], why: "Native to Lake Victoria and its neighbors." })),
  ...["=172", "1721", "1723", "1724", "1725", "1727"].map((at) => ({ at, standing: "wild" as Standing, names: ["Oreochromis niloticus", "Lates niloticus", "Coptodon zillii"], why: at === "=172" ? "Native to the Nile; brought to Lake Victoria in the 1950s." : "Native to the Nile, and brought to other waters." })),
  ...["71", "72", "73", "74", "75", "772"].map((at) => ({ at, standing: "introduced" as Standing, names: ["Oncorhynchus mykiss"], why: "Native to rivers of the Pacific slope; stocked here for angling (USGS)." })),
  // the Pacific slope: Moyle, Inland Fishes of California (2002); USGS profiles
  ...["774", "781", "782", "783", "81"].map((at) => ({ at, standing: "wild" as Standing, names: ["Oncorhynchus mykiss", "Oncorhynchus tshawytscha", "Oncorhynchus kisutch", "Oncorhynchus nerka", "Oncorhynchus keta"], why: "Native here, and also raised in hatcheries and stocked." })),
  ...["772", "773", "774", "781", "782", "783"].map((at) => ({ at, standing: "introduced" as Standing, names: EASTERN, why: "Native east of the Rocky Mountains; brought to western rivers." })),
  // the world list calls it introduced to the Fraser; Stapanian and others 2009 (Fish and Fisheries): endemic to western Canada
  { at: "783", standing: "wild", names: ["Lota lota"], why: "Native to western Canada east of the coast range. Those of the lower Fraser most likely came down from there.", checked: "Stapanian and others 2009, doi 10.1111/j.1467-2979.2009.00340.x" },
  { at: "8", standing: "wild", names: ["Esox lucius", "Dallia pectoralis"], why: "Native to the rivers of the north." },
  { at: "782", standing: "introduced", names: ["Salvelinus namaycush", "Esox lucius"], why: "Native east and north of the Columbia; brought to its lakes." },
  { at: "7748", standing: "wild", names: ["Pacifastacus leniusculus"], why: "Native to the Klamath, and brought to other rivers." },
  { at: "774", standing: "introduced", names: ["Pacifastacus leniusculus"], why: "Native farther north; brought to central California." },
  { at: "7744", standing: "doubtful", names: ["Hypomesus olidus"], why: "The delta smelt was recorded under this name until 1963." },
  { at: "7", standing: "introduced", names: ["Salmo trutta × Salvelinus fontinalis"], why: "Tiger trout: a cross of brown and brook trout, raised in hatcheries." },
  { at: "78", standing: "wild", names: ["Pacifastacus leniusculus"], why: "Native to the northwest, and brought to other rivers." },
  { at: "2", standing: "wild", names: ["Salmo trutta"], why: "Native to Europe's rivers, and also stocked." },
  { at: "624", standing: "wild", names: ["Cichla kelberi", "Cichla piquiti"], why: "Native to the Tocantins and Araguaia, and brought to other rivers of Brazil (Kullander and Ferreira 2006).", checked: "Kullander and Ferreira 2006" },
  { at: "564", standing: "wild", names: ["Hypseleotris klunzingeri"], why: "Native to the Murray–Darling." },
  { at: "122", standing: "wild", names: ["Bagrus meridionalis"], why: "Native to Lake Malawi and its rivers." },
  { at: "564", standing: "wild", names: ["Bidyanus bidyanus", "Cherax destructor"], why: "Native to the Murray–Darling, and moved to other rivers of Australia." },
  { at: "2", standing: "doubtful", names: ["Coregonus alpenae", "Coregonus hoyi", "Coregonus artedi", "Oncorhynchus apache", "Procambarus alleni", "Anguilla dieffenbachii", "Labidochromis caeruleus"], why: "Lives in another part of the world. Here it may be an aquarium or museum specimen, a released pet or a mistake." },
  { at: "2", standing: "wild", names: ["Salvelinus umbla"], why: "Native to lakes of the Alps, and also stocked." },
  { at: "64275", standing: "introduced", names: ["Serrasalmus marginatus"], why: "Native below the old Sete Quedas falls; it came up the Paraná when the Itaipu dam drowned them in 1982." },
  { at: "64", standing: "wild", names: ["Piaractus mesopotamicus", "Brycon hilarii", "Serrasalmus marginatus", "Phalloceros caudimaculatus", "Bryconamericus exodon", "Hoplisoma paleatum", "Abramites hypselonotus", "Erythrinus erythrinus", "Astronotus crassipinnis", "Cheirodon interruptus"], why: "Native to the Paraná and Paraguay." },
  { at: "4130", standing: "wild", names: ["Silurus asotus", "Hemibarbus labeo", "Rhynchocypris oxycephala", "Oncorhynchus keta", "Misgurnus anguillicaudatus", "Abbottina rivularis", "Cristaria plicata"], why: "Native to Japan, and also moved to other rivers there." },
  { at: "4130", standing: "introduced", names: ["Channa argus", "Channa maculata", "Monopterus albus", "Ctenopharyngodon idella"], why: "Brought to Japan from the mainland of Asia." },
  ...["772", "773", "774", "781", "782", "783"].map((at) => ({ at, standing: "doubtful" as Standing, names: ["Margaritifera margaritifera", "Anodonta cygnea"], why: "A European mussel. Old western records under this name are most likely of a western relative." })),
  { at: "4", standing: "doubtful", names: ["Fusconaia mitchelli"], why: "A mussel of Texas: a mistake, most likely." },
  { at: "232", standing: "wild", names: ["Leuciscus idus", "Chondrostoma nasus", "Ballerus ballerus"], why: "Native here, and moved to other rivers of these countries." },
  { at: "232", standing: "wild", names: ["Salmo trutta", "Salmo salar"], why: "Native here, and also stocked." },
  { at: "233", standing: "wild", names: ["Salmo trutta", "Salmo salar"], why: "Native here, and also stocked." },  // freshwater shrimp: the one of western Mediterranean rivers that came north and east by the ship canals, and the cherry shrimp
  ...["2326", "2327", "2328", "227"].map((at) => ({ at, standing: "introduced" as Standing, names: ["Atyaephyra desmarestii"], why: "Native to rivers around the western Mediterranean; it spread to this river through the canals that join Europe's rivers.", checked: "Bláha and others 2025, doi 10.1051/kmae/2025004" })),
  // mammals (2027-01-01)
  { at: "774", standing: "doubtful", names: ["Hippopotamus amphibius"], why: "Native to Africa. These are tissue samples of zoo animals." },
  { at: "2330", standing: "wild", names: ["Castor fiber"], why: "Native: hunted out some centuries ago, and brought back since 2009.", checked: "Halley and others 2021, doi 10.1111/mam.12216" },
  // crocodilians that never lived where a museum's label puts them (their labels, read 2027-01-01)
  { at: "732577", standing: "doubtful", names: ["Tomistoma schlegelii"], why: "Native to Southeast Asia. These are bones from a phosphate mine, collected in 1915: fossils of an extinct relative, filed under the living species." },
  { at: "742", standing: "doubtful", names: ["Osteolaemus tetraspis"], why: "Native to Africa. These specimens are animals of a zoo in Nebraska, or have no closer place than the country." },
  { at: "413", standing: "introduced", names: ["Neocaridina davidi"], why: "Native to China, Korea, Taiwan and Vietnam; brought to Japan as bait and for aquariums.", checked: "U.S. Fish and Wildlife Service 2025, Ecological Risk Screening Summary" },
];

/** Where whole genera and families, or single species, are never native: a river's plain records of them are stocked fish,
 *  released pets or mistakes. A few records are doubtful, more are introduced. After LOCAL, which can say otherwise.
 *  Drawn up on 2026-12-24 from general knowledge of these faunas. Compared the same day with the two published lists of
 *  nativity.ts, which win where they speak of the river (settle); lines they do not cover are NOT checked and an
 *  ichthyologist should review them. Works to check against: Page and Burr, Peterson Field Guide to Freshwater Fishes (2011);
 *  Moyle, Inland Fishes of California (2002); USGS Nonindigenous Aquatic Species profiles; Nelson, Fishes of the World. */
interface Beyond { at: string[]; from: string; genera?: string[]; families?: string[]; names?: string[]; map?: string; except?: string[]; never?: boolean } // never: nobody brings it; records there are specimens or mistakes
const WEST = ["772", "773", "774", "781", "782", "783"]; // Colorado, Great Basin, California with the Klamath, Oregon coast, Columbia, Fraser to southern Alaska
const EAST_OF_ROCKIES = "east of the Rocky Mountains";
const ELSEWHERE = "another part of the world";
const ELSEWHERE_WEST = "other western rivers";
const BEYOND: Beyond[] = [
  { at: ["1", "2", "6", "7", "8"], from: "eastern Asia", genera: ["Sinanodonta"] },
  { at: WEST, from: EAST_OF_ROCKIES, families: ["Centrarchidae", "Percidae", "Moronidae", "Ictaluridae"], except: ["Archoplites interruptus", "Ictalurus pricei"] },
  { at: WEST, from: EAST_OF_ROCKIES, genera: ["Faxonius", "Procambarus", "Cambarus", "Umbra", "Culaea", "Notemigonus", "Pimephales", "Semotilus", "Luxilus", "Notropis", "Nocomis", "Phenacobius", "Macrhybopsis", "Campostoma", "Lucania", "Menidia", "Ictiobus", "Carpiodes", "Moxostoma", "Hypentelium", "Herichthys", "Hiodon", "Lepisosteus", "Polyodon", "Aphredoderus"], except: ["Campostoma ornatum"] },
  { at: WEST, from: EAST_OF_ROCKIES, names: ["Cyprinella lutrensis", "Cyprinella venusta", "Fundulus zebrinus", "Fundulus kansae", "Fundulus sciadicus", "Fundulus diaphanus", "Fundulus grandis", "Cyprinodon variegatus", "Cyprinodon rubrofluviatilis", "Gambusia affinis", "Gambusia holbrooki", "Poecilia latipinna", "Astyanax mexicanus", "Acipenser fulvescens", "Salmo salar", "Osmerus mordax", "Anguilla rostrata", "Rhinichthys atratulus", "Esox americanus", "Esox masquinongy", "Hybopsis amblops"] },
  { at: ["772", "773", "774", "781", "782"], from: "the north and east of the continent", names: ["Esox lucius", "Salvelinus namaycush", "Salvelinus alpinus", "Thymallus arcticus", "Coregonus clupeaformis", "Hybognathus hankinsoni"] },
  { at: ["772", "773", "774", "782"], from: EAST_OF_ROCKIES, names: ["Catostomus commersonii", "Hybognathus placitus"] },
  { at: ["772", "773", "781", "782", "783"], from: "the rivers of California", names: ["Archoplites interruptus", "Oncorhynchus aguabonita", "Lavinia exilicauda", "Mylopharodon conocephalus"] },
  { at: ["7748"], from: "the rivers of central California", names: ["Archoplites interruptus"] }, // the Klamath
  { at: [...WEST, "81"], from: "the Atlantic coast", names: ["Alosa sapidissima", "Alosa pseudoharengus", "Alosa aestivalis"] },
  { at: WEST, from: EAST_OF_ROCKIES, names: ["Dorosoma petenense", "Dorosoma cepedianum", "Aplodinotus grunniens"] },
  { at: ["7255", "7256", "7257", "7258", "7259", "742"], from: "the Atlantic coast", names: ["Alosa pseudoharengus", "Alosa aestivalis"] }, // the Great Lakes above Niagara Falls
  { at: ["7256", "7257", "7258", "7259", "7326", "7327", "7328", "7329", "741", "742", "743", "751", "752"], from: "the Atlantic coast", names: ["Alosa sapidissima", "Alosa pseudoharengus", "Alosa aestivalis"] },
  { at: ["1", "2", "3", "4", "5", "7", "8"], from: "South America", families: ["Potamotrygonidae"] },
  { at: ["2", "3", "4", "5", "6", "7", "8"], from: "West Africa", names: ["Periophthalmus barbarus", "Pelmatolapia mariae"] },
  // mammals (Mammal Diversity Database 2.5, countries where native): nobody settled these abroad
  { at: ["1", "2", "3", "4", "5", "7", "8"], from: "South America", names: ["Inia geoffrensis", "Sotalia fluviatilis", "Trichechus inunguis", "Pteronura brasiliensis", "Lontra provocax"], never: true },
  { at: ["1", "2", "3", "4", "5", "8"], from: "the Americas", names: ["Lontra canadensis", "Lontra longicaudis", "Hydrochoerus hydrochaeris", "Hydrochoerus isthmius"], never: true },
  { at: ["6"], from: "North America", names: ["Lontra canadensis"], never: true },
  { at: ["71", "72", "73", "74"], from: "South America", names: ["Hydrochoerus hydrochaeris"] },
  { at: ["1", "2", "3", "5", "6", "7", "8"], from: "South Asia", names: ["Platanista gangetica", "Platanista minor"], never: true },
  { at: ["1", "3", "6", "7", "8"], from: "Asia", names: ["Lutra sumatrana", "Aonyx cinereus", "Lutrogale perspicillata", "Lipotes vexillifer"], never: true },
  { at: ["2", "3", "4", "5", "6", "7", "8"], from: "Africa", names: ["Trichechus senegalensis", "Aonyx capensis", "Aonyx congicus", "Hydrictis maculicollis", "Choeropsis liberiensis", "Potamogale velox", "Micropotamogale lamottei", "Micropotamogale ruwenzorii"], never: true },
  { at: ["6"], from: "Africa", names: ["Hippopotamus amphibius"] }, // Colombia, from a private zoo
  { at: ["2", "3", "4", "5", "7", "8"], from: "Africa", names: ["Hippopotamus amphibius"], never: true },
  { at: ["1", "2", "3", "4", "6", "7", "8"], from: "Australia and New Guinea", names: ["Ornithorhynchus anatinus", "Hydromys chrysogaster"], never: true },
  { at: ["1", "5", "6", "7", "8"], from: "Europe and Asia", names: ["Castor fiber"], never: true },
  { at: ["6", "7", "8"], from: "Europe, Asia and North Africa", names: ["Lutra lutra"], never: true },
  { at: ["1", "3", "4", "5", "6", "7", "8"], from: "the Pyrenees and Iberia", names: ["Galemys pyrenaicus"], never: true },
  { at: ["2", "3", "4", "5", "6", "7", "8"], from: "West and Central Africa", names: ["Osteolaemus tetraspis"], never: true },
  { at: ["1", "2", "3", "6", "7", "8"], from: "Southeast Asia", names: ["Tomistoma schlegelii"], never: true },
  { at: ["71", "72", "73", "74", "762", "765"], from: "Mexico to South America", names: ["Caiman crocodilus"] }, // Florida, Cuba and Puerto Rico: USGS, IUCN GISD
  { at: ["444", "5"], from: "China, Korea, Taiwan and Vietnam", names: ["Neocaridina davidi"] },
  { at: ["5"], from: "the North Pacific and its rivers", names: ["Oncorhynchus nerka", "Oncorhynchus keta", "Oncorhynchus gorbuscha", "Oncorhynchus kisutch"] },
  { at: ["1", "2", "3", "5", "6", "7", "8"], from: "southern Asia", genera: ["Pethia"] },
  // Nelson, Fishes of the World: families that live in one part of the world only
  { at: ["1", "2", "3", "6", "7", "8"], from: "southern and eastern Asia", families: ["Botiidae", "Balitoridae", "Gastromyzontidae", "Gyrinocheilidae", "Adrianichthyidae"] },
  { at: ["11", "12", "13", "14", "15", "16", "17", "2", "3", "4", "5", "6", "7", "8"], from: "Madagascar", families: ["Bedotiidae"] },
  { at: ["1", "2", "3", "4", "51", "52", "53", "54", "55", "57", "6", "7", "8"], from: "Queensland in Australia", names: ["Neoceratodus forsteri"] },
  { at: ["725"], from: "the warm Atlantic and Gulf coasts", names: ["Evorthodus lyricus"] },
  { at: ["3", "4", "5", "6", "7", "8"], from: "Europe and North Africa", names: ["Alosa alosa", "Alosa fallax", "Alosa agone"] },
  { at: ["1", "2", "3", "6", "7", "8"], from: "eastern Asia", genera: ["Clupanodon", "Konosirus", "Rhinogobius", "Tridentiger", "Gymnogobius", "Odontobutis", "Pseudogobius"] },
  { at: ["1", "2", "3", "5", "6", "7", "8"], from: "China", names: ["Tenualosa reevesii"] },
  { at: ["71", "72", "73", "74", "75"], from: "the rivers of the Pacific slope", names: ["Cottus asper", "Cottus aleuticus", "Cottus leiopomus", "Cottus confusus", "Cottus rhotheus"] },
  { at: WEST, from: EAST_OF_ROCKIES, names: ["Cottus hypselurus", "Cottus carolinae", "Cottus immaculatus", "Cottus girardi", "Cottus caeruleomentum"] },
  { at: ["1", "2", "3", "4", "5"], from: "North America", names: ["Aplodinotus grunniens"] },
  // FishBase, ranges: single-river and single-island fishes that museums' databases place in the Mississippi
  { at: ["7"], from: "the streams of Hawaii", names: ["Sicyopterus stimpsoni"], never: true },
  { at: ["71", "72", "73", "742"], from: "the Gila River in Arizona and New Mexico", names: ["Meda fulgida"], never: true },
  { at: ["71", "72", "73", "742"], from: "springs and wells of south-central Texas", names: ["Etheostoma fonticola", "Trogloglanis pattersoni"], never: true },
  { at: ["742"], from: "the Arctic and northern Eurasia", names: ["Coregonus pidschian"], never: true },
  { at: ["71", "72", "73", "74"], from: "Central America", names: ["Dendrobates auratus"], never: true },
  { at: ["773", "774"], from: "Japan", names: ["Hypomesus nipponensis"] },
  { at: ["773", "774", "781", "782", "783"], from: "the rivers of Arizona", names: ["Oncorhynchus apache", "Oncorhynchus gilae"] },
  { at: ["772", "773"], from: "the rivers that reach the Pacific farther north", names: ["Oncorhynchus nerka", "Oncorhynchus kisutch", "Oncorhynchus tshawytscha"] },
  { at: ["772"], from: ELSEWHERE_WEST, names: ["Richardsonius balteatus", "Gila atraria", "Catostomus ardens"] },
  { at: ["772"], from: "rivers east and north of the Colorado", names: ["Lota lota", "Catostomus catostomus", "Couesius plumbeus"] },
  { at: ["7732"], from: "the coastal rivers of southern California", names: ["Gila orcuttii"] },
  { at: ["773"], from: "the Pacific northwest", names: ["Pacifastacus leniusculus"] },
  { at: ["782"], from: ELSEWHERE_WEST, names: ["Iotichthys phlegethontis", "Deltistes luxatus", "Chasmistes brevirostris", "Relictus solitarius", "Oncorhynchus henshawi"] },
  { at: ["71", "72", "73", "74", "75", "76"], from: "the rivers of the Pacific northwest", names: ["Pacifastacus leniusculus"] },
  { at: ["71", "72", "73", "74", "75"], from: "the Pacific and its rivers", names: ["Oncorhynchus tshawytscha", "Oncorhynchus kisutch", "Oncorhynchus nerka", "Oncorhynchus gorbuscha", "Oncorhynchus keta", "Oncorhynchus aguabonita"] },
  { at: ["71", "72", "73", "74", "75"], from: ELSEWHERE, names: ["Archoplites interruptus", "Nematolebias whitei"] },
  { at: ["725"], from: "Florida", names: ["Lepisosteus platyrhincus"] },
  { at: ["7255", "7256", "7257", "7258", "7259", "742"], from: "the Atlantic coast", names: ["Morone americana"] }, // the Great Lakes, through the canals
  { at: ["71", "72", "73", "74", "75"], from: "Arizona and New Mexico", names: ["Oncorhynchus apache", "Oncorhynchus gilae"] },
  // the Great Lakes above Lake Erie, and the Mississippi
  { at: ["7256", "7257", "7258", "7259", "742"], from: "the Atlantic coast", names: ["Osmerus mordax", "Petromyzon marinus", "Salmo salar", "Lepomis auritus", "Ameiurus catus"] },
  { at: ["7256", "7258", "7259", "7424", "7428", "7429"], from: "the Ohio River's basin", names: ["Faxonius rusticus"] },
  { at: ["742"], from: "Florida", names: ["Micropterus floridanus"] },
  { at: ["742"], from: "rivers west and south of the Mississippi", names: ["Herichthys cyanoguttatus", "Richardsonius balteatus", "Gila atraria"] },
  { at: ["7424", "7429"], from: "rivers farther east", names: ["Salvelinus fontinalis"] },
  { at: ["74294", "74296", "74298"], from: "rivers farther north and east", names: ["Salvelinus namaycush", "Lepomis gibbosus"] },
  { at: ["74294"], from: "the far north and the upper Missouri", names: ["Thymallus arcticus"] },
  { at: WEST, from: EAST_OF_ROCKIES, map: "unionida", except: ["Anodonta californiensis", "Anodonta kennerlyi", "Anodonta nuttalliana", "Anodonta oregonensis", "Beringiana beringiana", "Gonidea angulata", "Margaritifera falcata", "Margaritifera margaritifera", "Anodonta cygnea", "Sinanodonta woodiana"] },
  { at: ["8"], from: "waters farther south or east", names: ["Esox masquinongy", "Margaritifera margaritifera", "Rhinichthys atratulus"] },
  { at: ["731"], from: "the rivers west of the Appalachians", names: ["Etheostoma caeruleum", "Etheostoma rufilineatum", "Etheostoma zonale", "Luxilus coccogenis", "Luxilus chrysocephalus", "Notropis telescopus", "Notropis photogenis", "Percina burtoni", "Cyprinella galactura", "Cyprinella whipplei", "Eurynia dilatata", "Potamilus alatus", "Lampsilis ovata", "Platynaias compressa", "Uniomerus tetralasmus", "Esox lucius", "Esox masquinongy", "Pomoxis annularis", "Faxonius ozarkae"] },
  // Britain: only the rivers that joined the Rhine when the North Sea was dry have native barbel
  { at: ["23301", "23302", "234"], from: "rivers farther east", names: ["Barbus barbus"] },
  { at: ["233", "234"], from: "the European mainland and Asia", names: ["Cyprinus carpio", "Sander lucioperca", "Silurus glanis", "Leuciscus idus", "Carassius auratus", "Carassius gibelio", "Pontastacus leptodactylus", "Rhodeus sericeus", "Rhodeus amarus"] },
  { at: ["4130"], from: ELSEWHERE, names: ["Silurus glanis", "Hypomesus transpacificus", "Balantiocheilos melanopterus", "Margaritifera margaritifera", "Mogurnda adspersa", "Trichopodus trichopterus", "Salmo trutta", "Paramisgurnus dabryanus", "Hemiculter leucisculus", "Lefua costata"] },
  { at: ["64"], from: "the Amazon and other rivers farther north", names: ["Arapaima gigas", "Colossoma macropomum", "Cichla ocellaris", "Cichla temensis", "Cichla monoculus", "Cichla kelberi", "Cichla piquiti", "Astronotus ocellatus", "Geophagus proximus", "Poecilia reticulata"] },
  { at: ["1", "2", "3", "4", "5"], from: "the Americas", families: ["Centrarchidae", "Ictaluridae", "Goodeidae", "Loricariidae", "Serrasalmidae", "Characidae", "Acestrorhamphidae", "Dendrobatidae", "Moronidae"], except: ["Dicentrarchus labrax", "Dicentrarchus punctatus"] },
  { at: ["1", "2", "3", "4", "5"], from: "the Americas", genera: ["Alfaro", "Belonesox", "Brachyrhaphis", "Carlhubbsia", "Cnesterodon", "Gambusia", "Girardinus", "Heterandria", "Limia", "Phalloceros", "Poecilia", "Poeciliopsis", "Priapella", "Pseudoxiphophorus", "Xiphophorus"] },
  { at: ["2"], from: "the Pacific", names: ["Oncorhynchus nerka", "Oncorhynchus keta", "Oncorhynchus gorbuscha"] },
  { at: [...WEST, "3", "5", "8"], from: "warmer waters", families: ["Cichlidae"] },
  { at: ["6", "7", "8"], from: ELSEWHERE, families: ["Osphronemidae", "Channidae", "Melanotaeniidae"], genera: ["Puntigrus", "Balantiocheilos", "Pethia", "Barbonymus", "Gobio", "Chela"] },
];

function beyond(sp: RawSpecies, pfaf: string): Beyond | undefined {
  const genus = String(sp.scientificName).split(" ")[0];
  return BEYOND.find((x) => x.at.some((c) => pfaf.startsWith(c)) && !x.except?.includes(sp.scientificName)
    && (x.names?.includes(sp.scientificName) || x.genera?.includes(genus) || x.families?.includes(String(sp.family)) || (x.map && x.map === sp.map)));
}

/** Extinct for millions of years: fossils that a museum recorded as plain specimens. */
const FOSSIL_GENERA = new Set(["Amiopsis", "Solnhofenamia", "Caturus", "Lepidotes", "Vorhisia", "Dastilbe", "Notogoneus", "Erismatopterus", "Percopsiformorum", "Tarsichthys", "Taubateia", "Propotomida"]);
const FOSSIL_SPECIES = new Set(["Acipenser albertensis", "Alligator hailensis", "Melanosuchus latrubessei", "Crocodylus anthropophagus", "Crocodylus falconensis", "Crocodylus selaslophensis", "Crocodylus solaris", "Crocodilus humilis", "Brachyplatystoma promagdalena"]); // of genera that still live. Both lists also in data-pipeline/exclusions.py
export const isFossil = (name: unknown): boolean => FOSSIL_GENERA.has(String(name).split(" ")[0]) || FOSSIL_SPECIES.has(String(name).split(" ").slice(0, 2).join(" "));
export const FOSSIL_WHY = "A fossil: this animal died out millions of years ago.";

/** Introduced because it is on another continent than all of its native range. */
export function fromElsewhere(name: string, hybasId: unknown): boolean {
  const native = NATIVE_REGIONS[String(name)];
  const region = String(hybasId ?? "")[0] || "";
  return Boolean(native && /[1-9]/.test(region) && !native.includes(region));
}

export interface RawSpecies { scientificName: string; taxonKey: string; family?: string; iucnRedListCategory?: string; count?: number; firstYear?: number | null; lastYear?: number | null; est?: any; far?: number; map?: string; }

export interface LifeSpecies {
  key: string;
  name: string; // scientific
  common: string; // everyday name, or ""
  family: string;
  group: string; // LIFE_GROUPS id
  iucn: string;
  count: number;
  first: number; // 0: undated
  last: number;
  standing: Standing;
  why: string; // the reason for the standing, one sentence; "" for wild
  checked: string; // the published list or work that says the same; "" where we have none
  map: string; // the map it is on
  joined: { name: string; key: string; count: number; first: number; last: number }[]; // earlier names folded in
  note: string; // about the names
  traits?: FishTraits | null; // once fish-traits.json is read (traits.ts)
}

/** {name, places}: species-lite.json's row for a key. */
export function liteOf(lite: any, key: string): { common: string; griis: string[]; away: string; sea: boolean } {
  const r = lite && lite.species ? lite.species[key] : null;
  return { common: Array.isArray(r) ? String(r[0] || "") : "", griis: Array.isArray(r) && r[1] ? String(r[1]).split(" ") : [], away: Array.isArray(r) ? String(r[2] || "") : "", sea: Array.isArray(r) && r[3] === 1 };
}

/** A standing, why, and what it rests on: "local", "rule" (BEYOND, NATIVE_REGIONS), "stray", "sea", "records",
 *  "national", "fossil"; "" where nothing is known. checked: the published list or work that says the same. */
export interface Stand { standing: Standing; why: string; by: string; checked: string; disputed?: boolean; lists?: string[] /* the countries whose checklist has it as introduced */ }

type LandList = "fishbase" | "sealife" | "santos" | "mdd";
/** Puts our own rules beside the published lists (nativity.ts). A list settles what our rules left open, and wins where
 *  our rule was never checked; where two are equally good and disagree, the page says so. */
export function settle(st: Stand, said: Said | null, list: LandList = "fishbase", count = 99): Stand {
  const river = settleRiver(st, said);
  return river.checked || !said ? river : settleLand(settleOther(river, said), said, list, count);
}

/** Mussels and crayfishes, by basin. */
function settleOther(st: Stand, said: Said): Stand {
  if (!said.other || st.by === "fossil") return st;
  const as = said.listed ? ` (there as ${said.listed})` : "";
  const native = said.other === "mussels" || said.other === "europe";
  if (native) return st.standing === "introduced" ? st : { ...st, standing: "wild", why: said.other === "mussels" ? "On the list of native mussels for this part of the United States." : "Among the native mussels of this river in a dataset checked by specialists.", checked: LISTS[said.other as "mussels" | "europe"].name + as };
  if (said.other === "nas-native") return st.standing === "introduced" ? st : { ...st, standing: "wild", why: st.why || (said.also ? "Partly within the native range that the U.S. Geological Survey describes for it, which also records it as introduced to some of the watersheds here." : "Within the native range that the U.S. Geological Survey describes for it."), checked: LISTS.nas.name + as };
  if (said.other === "stray") return st.standing === "wild" && !st.by ? { ...st, standing: "doubtful", why: "A mussel of other rivers. The published list does not have it in this part of North America, and nearly all its records are from elsewhere: probably mislabeled or mistaken.", checked: LISTS.mussels.name + as } : st;
  if (st.by === "local" && st.standing === "wild") return st;
  // a whole river, a few of its watersheds: the crayfish is often native to the others
  if (said.other === "nas-part") return st.standing === "wild" && !st.why ? { ...st, why: "The U.S. Geological Survey records it as introduced to parts of this river. It may be native to the rest.", checked: LISTS.nas.name + as } : st;
  return { ...st, standing: "introduced", why: st.standing === "introduced" && st.why ? st.why : said.other === "nas" ? "Native to other rivers of North America; the U.S. Geological Survey records it as introduced to this watershed." : "Brought from eastern Asia.", checked: LISTS[said.other === "nas" ? "nas" : "europe"].name + as };
}

/** The last resort: a list by country. It settles what nothing else does, and never against our own list. */
function settleLand(st: Stand, said: Said, list: LandList, count: number): Stand {
  if (st.checked || !said.lands || st.standing === "doubtful" || st.standing === "sea") return st;
  const from = LISTS[list].name + BY_COUNTRY, where = namesOf(said.landNames || []);
  if (said.lands === "elsewhere") return st.standing === "wild" && !st.by && count <= 4 ? { ...st, standing: "doubtful", why: "A published list has it in no country of this part of the world, and there are only a few records here: probably a mislabeled jar, a mistake or a released animal.", checked: from } : st.standing === "wild" && !st.by ? { ...st, standing: "introduced", why: "Native only to other parts of the world, says a published list by country.", checked: from } : st;
  // 2027-01-02: one country's checklist says nothing about its neighbors: a poison frog of Brazil and Colombia, introduced to Ecuador
  const home = (said.landNames || []).filter((c) => !st.lists?.includes(c));
  if (said.lands === "native" && st.by === "national" && st.standing === "maybe" && st.lists?.length && home.length)
    return { ...st, standing: "wild", why: `${list === "santos" ? "Known in the wild from" : "Native to"} ${namesOf(home)}. That ${list === "santos" ? "study" : "list"} is by country, so it does not say in which rivers. Introduced to ${namesOf(st.lists)}, says the national checklist there (GRIIS).`, checked: from };
  if (said.lands === "native") return st.standing === "wild" ? { ...st, why: st.why || `${list === "santos" ? "Known in the wild from" : "Native to"} ${where}. That ${list === "santos" ? "study" : "list"} is by country, so it does not say in which rivers.`, checked: from } : st;
  if (st.by === "local" && st.standing === "wild") return st;
  return { ...st, standing: "introduced", why: st.standing === "introduced" && st.why ? st.why : `Introduced to ${where}, says a published list by country.`, checked: from };
}

const landNames = typeof Intl !== "undefined" && "DisplayNames" in Intl ? new Intl.DisplayNames(["en"], { type: "region" }) : null;
const landName = (code: string): string => { try { const n = landNames?.of(code) || code; return /^(United|Netherlands|Czech Rep|Philippines|Bahamas|Dominican Rep|Central African)/.test(n) ? `the ${n}` : n; } catch { return code; } };

const namesOf = (codes: string[]): string => codes.map(landName).join(", ").replace(/, ([^,]*)$/, " and $1");

function settleRiver(st: Stand, said: Said | null): Stand {
  if (!said || st.by === "fossil" || st.by === "sea") return st;
  const river = said.river, as = said.listed ? ` (there as ${said.listed})` : "";
  const world = `${LISTS.world.name}${as}`, usgs = `${LISTS.usgs.name}${as}`, outside = `${usgs}, which maps its native range elsewhere`;
  if (st.checked) return st; // written with its source, for this very river
  const own = st.by === "local" || st.by === "rule";
  if (said.usgs === "native" && !(own && st.standing === "introduced" && said.world === "introduced")) return { ...st, standing: "wild", why: st.standing === "wild" && st.why && own ? st.why : "Native here.", checked: usgs };
  if (said.usgs === "introduced") return { ...st, standing: "introduced", why: st.standing === "introduced" && own ? st.why : "Native to other rivers of North America; brought to this one.", checked: usgs };
  if (st.by === "local" && st.standing === "doubtful") return st;
  if (said.world === "introduced") {
    if (own && st.standing === "wild") return { ...st, standing: "maybe", why: `Our own list calls it native here; the published list we use calls it introduced to the ${river}.`, checked: "", disputed: true };
    if (said.part && !said.usgs && st.standing !== "introduced") return { ...st, standing: "maybe", why: `A published list calls it introduced to the ${river}, which it takes as one river. It may be native to a part of it, such as the reaches near the sea.`, checked: world };
    return { ...st, standing: "introduced", why: st.standing === "introduced" && own ? st.why : `Introduced to the ${river}, says a published list of the fishes of the world's rivers.`, checked: world };
  }
  if (said.world === "native") {
    if (said.usgs === "outside" && said.part) return st.standing === "introduced" || st.standing === "doubtful" ? { ...st, checked: outside }
      : { ...st, standing: "wild", why: `Native to the ${river}, which the list takes as one river. The U.S. Geological Survey does not map it as native in this part.`, checked: world }; // that map has gaps: not proof
    if (own && st.standing === "introduced") return said.part ? st : { ...st, standing: "maybe", why: `Our own list calls it introduced here; the published list we use calls it native to the ${river}.`, checked: "", disputed: true };
    if (said.part && st.by === "records") return st;
    return { ...st, standing: "wild", why: st.standing === "wild" && st.why && own ? st.why : said.part ? `Native to the ${river}, which the list takes as one river.` : `Native to the ${river}.`, checked: world };
  }
  if (said.few && st.standing === "wild" && !st.by) return { ...st, standing: "doubtful", why: `Known from other rivers. A published list of the fishes of the ${river} does not name it, and there are only a few records in the whole river: a mistaken identification, a mistyped place or a released fish are all possible.`, checked: world };
  if (said.elsewhere && !said.usgs && (st.standing === "introduced" || st.standing === "doubtful")) return { ...st, checked: `${world}, which lists it as native only to other parts of the world` };
  if (said.usgs === "outside" && (st.standing === "introduced" || st.standing === "doubtful")) return { ...st, checked: outside };
  return st;
}

/** 2026-12-26: without a source that has the species here or in the country, far-off records do not make it "presumed
 *  native": all of them far from the others of its kind, or a few of them far from every basin where a source has it native. */
function farAlone(st: Stand, said: Said | null): Stand {
  if (st.standing !== "wild" || st.checked) return st;
  if (st.why.endsWith(FAR_NOTE)) return { ...st, standing: "doubtful", by: "far" };
  if (said?.farFromHome === "many" && !st.why) return { ...st, standing: "maybe", why: "Every river where a published source has it as native is more than 1,500 km away, yet it is recorded here again and again. Introduced populations look like that; an unknown native one is possible too.", by: "far" };
  return said?.farFromHome && !st.why ? { ...st, standing: "doubtful", why: "Every river where a published source has it as native is more than 1,500 km away, and there are only a few records here: a wrong name, a specimen from elsewhere or a released animal are as likely as an unknown native.", by: "far" } : st;
}

const standAs = (st: Stand) => ({ standing: st.standing, why: st.why, checked: st.checked });

const FAR_NOTE = "Either few have looked in between, or it is a mistake.";
export function standingOf(sp: RawSpecies, hybasId: unknown, countries: string[], griis: string[], away = "", pfaf = "", sea = false, said: Said | null = null): Stand {
  const rule = ruleOf(sp, hybasId, countries, griis, away, pfaf, sea);
  if (rule.standing === "introduced" && !rule.checked && (rule.by === "local" || rule.by === "rule") && USGS_HOME.has(String(sp.scientificName))) rule.checked = LISTS.nas.name;
  if (rule.standing === "introduced" && !rule.checked && rule.by === "rule" && otherAnimal(sp.map, sp.family)?.id === "mammal") rule.checked = `${LISTS.mdd.name}, which has it as native only elsewhere`;
  const st = farAlone(settle(rule, said, otherAnimal(sp.map, sp.family)?.lands || "fishbase", Number(sp.count) || 0), said);
  const moved = st.standing === "wild" && st.by !== "local" ? nationalList(griis, countries, hybasId).moved : "";
  return moved ? { ...st, why: `${st.why ? `${st.why} ` : ""}The checklist of ${landName(moved)} (GRIIS) has it as native and as introduced: people also brought it to other waters there. It does not say which.` } : st;
}

/** Far from home here: the USGS species profile (nas.er.usgs.gov) says which part of the world they are native to. */
const USGS_HOME = new Set(["Cherax quadricarinatus", "Sinanodonta woodiana", "Procambarus clarkii", "Procambarus virginalis", "Faxonius virilis", "Faxonius rusticus", "Faxonius immunis", "Pacifastacus leniusculus"]);

/** 2027-01-02: what the national checklists say for this river. Codes as species_lite.py writes them: "AU~" is native and
 *  introduced (the platypus: no verdict on a river), "CO?" of uncertain origin, "US@199" on a list of islands only (Hawaii). */
export function nationalList(griis: string[], countries: string[], hybasId: unknown): { any: boolean; listed: boolean; unsure: boolean; moved: string; lists: string[] } {
  const id = String(hybasId ?? ""), rows = griis.map((g) => g.match(/^([A-Z]{2})([!~?]?)(?:@(\d+))?$/)).filter((m) => m && countries.includes(m[1]) && (!m[3] || id.startsWith(m[3]))) as RegExpMatchArray[];
  return { any: rows.length > 0, lists: [...new Set(rows.filter((m) => !m[2] || m[2] === "!").map((m) => m[1]))], listed: rows.some((m) => !m[2] || m[2] === "!"), unsure: rows.some((m) => m[2] === "?"), moved: rows.find((m) => m[2] === "~")?.[1] || "" };
}

/** Sea fishes that the Catalogue of Life also gives fresh water. */
const SEA_FISH = new Set(["Sardina pilchardus"]);

function ruleOf(sp: RawSpecies, hybasId: unknown, countries: string[], griis: string[], away: string, pfaf: string, sea: boolean): Stand {
  const count = Number(sp.count) || 0;
  const intro = introducedRecords(sp.est);
  const native = Math.max(0, Number(sp.est && sp.est.native) || 0);
  const far = Math.max(0, Number(sp.far) || 0);
  if (isFossil(sp.scientificName)) return { standing: "doubtful", why: FOSSIL_WHY, by: "fossil", checked: "" };
  if (SEA_FISH.has(String(sp.scientificName))) sea = true;
  if (/ [×x] /.test(String(sp.scientificName))) return { standing: "doubtful", why: "A hybrid of two species, not a species of its own.", by: "fossil", checked: "" };
  if (OLD_NAMES[String(sp.taxonKey)]) return { standing: "doubtful", why: `An old name that only a few museum records from before 1960 carry. Today's species lists do not hold it as a species of its own; the animal is most likely here under its present name.`, by: "fossil", checked: "" };
  // a handful of records nobody calls introduced, in a country that does not list the fish: a European perch in Virginia is more likely a wrong name
  // 2027-01-01: a handful of crocodilians far from home are pets let go, whatever the record says: the Rhine's "introduced" American alligator
  const croc = otherAnimal(sp.map, sp.family)?.id === "croc" && count < 5, astray = !intro || croc;
  const strayHere = away.split(" ").some((a) => a[0] && a[0] === String(hybasId ?? "")[0]);
  if (fromElsewhere(sp.scientificName, hybasId) && (strayHere || croc) && count < 5 && astray && (croc || !nationalList(griis, countries, hybasId).any))
    return { standing: "doubtful", why: `Native to another part of the world. ${count === 1 ? "Its single record" : `Its ${count} records`} here may be a released animal, a museum specimen or a mistaken name.`, by: "stray", checked: "" };
  if (fromElsewhere(sp.scientificName, hybasId)) return { standing: "introduced", why: "Native to another part of the world.", by: "rule", checked: "" };
  const local = LOCAL.find((l) => (l.at[0] === "=" ? pfaf === l.at.slice(1) : pfaf.startsWith(l.at)) && l.names.includes(sp.scientificName));
  if (local) return { standing: local.standing, why: local.why, by: "local", checked: local.checked || "" };
  const other = beyond(sp, pfaf), from = other?.from;
  if (from) return (count < 5 || other.never) && astray ? { standing: "doubtful", why: `Native to ${from}. ${count === 1 ? "Its single record" : `Its ${count} records`} here may be stocked or released animals, or a mistake.`, by: "rule", checked: "" }
    : { standing: "introduced", why: `Native to ${from}; brought here by people.`, by: "rule", checked: "" };
  // where the species' records are, over the whole map (species_lite.py): in this part of the world only strays?
  const region = String(hybasId ?? "")[0] || "";
  const stray = away.split(" ").find((a) => a[0] === region && region);
  const { listed, unsure, lists } = nationalList(griis, countries, hybasId);
  if (stray && intro <= native && listed && stray.endsWith("!")) return { standing: "introduced", why: "Nearly all its records are from another part of the world, and this country lists it as introduced (GRIIS).", by: "stray", checked: "" };
  if (stray && intro <= native && !native && count >= 100) return { standing: "introduced", why: "Nearly all its other records are from another part of the world, and it is recorded here too often to be a mistake.", by: "stray", checked: "" };
  if (stray && intro <= native && !native && recordedAgain(count, sp.firstYear, sp.lastYear)) return { standing: "maybe", why: `Nearly all its other records are from another part of the world, but it was recorded here ${count.toLocaleString("en-US")} times since ${sp.firstYear}. Released and established populations look like that; no list or publisher settles it.`, by: "stray", checked: "" };
  if (stray && intro <= native && native < count * 0.5) return { standing: "doubtful", why: "Nearly all its records are from another part of the world. Here it may be an aquarium or museum specimen, a released pet or a mistake.", by: "stray", checked: "" };
  if (sea) return { standing: "sea", why: "Lives in the sea, or in the salt and brackish water of river mouths. Records here come from the coast or the tidal part of the river.", by: "sea", checked: "" };
  // far from its other records, yet in the same part of the world: a little surveyed river is as likely as a mistake
  if (far && far >= count && intro <= native) return { standing: "wild", why: `${count === 1 ? "Its only record here is" : `All ${count.toLocaleString("en-US")} records here are`} far from the others of its kind. ${FAR_NOTE}`, by: "", checked: "" };
  // publishers who disagree settle nothing: near-even votes used to make a fish introduced in one stretch and wild in the next
  if (intro > native && intro >= count * 0.05 && native * 2.5 >= intro) return { standing: "maybe", why: `Publishers disagree: ${intro.toLocaleString("en-US")} of its ${counted(count, "record")} here say it was introduced, ${native.toLocaleString("en-US")} say native.`, by: "records", checked: "" };
  // one publisher's word does not outweigh hundreds of records that say nothing
  if (intro > native && intro >= count * 0.05) return { standing: "introduced", why: `${intro.toLocaleString("en-US")} of its ${counted(count, "record")} here say it was introduced${native ? `, ${native.toLocaleString("en-US")} say native` : ""}.`, by: "records", checked: "" };
  if (intro >= native && listed) return { standing: "maybe", why: "Introduced somewhere in a country of this river (GRIIS); the records here do not settle whether that includes this river.", by: "national", checked: "", lists };
  if (intro >= native && unsure) return { standing: "maybe", why: "The national checklist (GRIIS) calls its origin in a country of this river uncertain; the records here do not settle it.", by: "national", checked: "" };
  return { standing: "wild", why: "", by: "", checked: "" };
}

// --- renamed species -------------------------------------------------------------------------------------

export interface Rename { from: string; to: string; since: number; where: (hybasId: string, lon: number, lat: number) => boolean; note: string; }

/** Names that changed hands: one species was split, so old records in some rivers stand under a name that now means
 *  another fish. Plain synonyms need no entry (the Catalogue of Life gives both names one key). Add one only with a
 *  published source and a place rule that leaves disputed areas out. */
export const RENAMES: Rename[] = [
  { from: "Proterorhinus marmoratus", to: "Proterorhinus semilunaris", since: 2009,
    // marmoratus stays the name of the fish of the Black Sea's coasts: joined only where the fish is an incomer
    where: (id, lon, lat) => id[0] === "7" || (id[0] === "2" && lat > 46.5 && lon < 15),
    note: "The tubenose goby of rivers was called Proterorhinus marmoratus until studies of its genes (Neilson and Stepien 2009) kept that name for the fish of the Black Sea's coasts. Records under both names here are counted as one fish." },
  { from: "Micropterus salmoides", to: "Micropterus nigricans", since: 2023,
    // The Florida bass keeps salmoides: Florida and the hybrid zone of the south-eastern coastal plain are left out.
    where: (id, lon, lat) => id[0] === "2" || id[0] === "7" && lon < -52 && lat > 26 && !(lat < 34.5 && lon > -89),
    note: "The largemouth bass was Micropterus salmoides until 2023, when fisheries scientists gave that name to the Florida bass and the largemouth became Micropterus nigricans. Records under both names here are counted as one fish; a few could be stocked Florida bass." },
  { from: "Serranochromis robustus", to: "Serranochromis jallae", since: 2020,
    // robustus stays the fish of Lake Malawi and the Shire, and of the rivers of south-eastern Africa it was brought to; the Luangwa is open
    where: (id, lon, lat) => id[0] === "1" && lat > -20 && lat < -8.2 && (lon < 30 || (lon < 32.3 && lat > -11.2)),
    note: "The nembwe of the Okavango, the upper Zambezi and the upper Congo was counted as a form of Serranochromis robustus, a fish of Lake Malawi, until 2020, when it became a species of its own, Serranochromis jallae (Stauffer and others 2020, 10.11646/zootaxa.4858.1.9). Records under both names here are counted as one fish." },
  { from: "Rhodeus sericeus", to: "Rhodeus amarus", since: 2007, where: (id, lon) => id[0] === "2" && lon < 60, // 2027-01-02: with the Volga and the Ural
    note: "The European bitterling was long counted as a form of Rhodeus sericeus, a fish of eastern Asia, and is now a species of its own, Rhodeus amarus (Kottelat and Freyhof 2007). Records under both names here are counted as one fish." },
  { from: "Stenodus leucichthys", to: "Stenodus nelma", since: 2007,
    // leucichthys stays the name of the fish of the Caspian Sea and its rivers
    where: (id, lon, lat) => "3789".includes(id[0]) || (id[0] === "2" && lat > 62),
    note: "The inconnu of the rivers that run to the Arctic Ocean was long counted as one species with the fish of the Caspian Sea, Stenodus leucichthys, and is now a species of its own, Stenodus nelma (Kottelat and Freyhof 2007). Records under both names here are counted as one fish." },
  { from: "Ambassis agrammus", to: "Pseudoambassis agrammus", since: 2024, where: (id) => id[0] === "5",
    note: "The sailfin glassfish was called Ambassis agrammus until it was moved to the genus Pseudoambassis (Ghazali and others 2024, in Eschmeyer's Catalog of Fishes). Records under both names here are counted as one fish." },
  // one fish that the names list holds under two genera (samefish.ts)
  ...Object.values(SAME_FISH).map(([from, , to]) => ({ from, to, since: 0, where: () => true,
    note: `The Catalogue of Life lists this fish under two names, ${to} and ${from}. Records under both names here are counted as one fish.` })),
];

const sure = (s: LifeSpecies) => Boolean(s.checked) && !s.checked.endsWith(BY_COUNTRY); // its source speaks of this river
/** Folds each earlier name into the present one, where both are recorded and the place rule holds. */
export function joinRenamed(rows: LifeSpecies[], hybasId: string, lon: number, lat: number, rules: Rename[] = RENAMES): LifeSpecies[] {
  let out = rows;
  for (const r of rules) {
    const old = out.find((s) => s.name === r.from);
    if (!old || !Number.isFinite(lon) || !Number.isFinite(lat) || !r.where(String(hybasId), lon, lat)) continue;
    const now = out.find((s) => s.name === r.to);
    const years = (a: number, b: number, f: (x: number, y: number) => number) => (a && b ? f(a, b) : a || b);
    const base = now || { ...old, name: r.to, count: 0, first: 0, last: 0, joined: [] };
    const merged: LifeSpecies = { ...base, count: base.count + old.count, first: years(base.first, old.first, Math.min), last: years(base.last, old.last, Math.max),
      iucn: r.since && !now ? "" : base.iucn && base.iucn !== "NE" ? base.iucn : r.since ? "" : old.iucn, /* a split species keeps its own assessment */ common: r.to === "Micropterus nigricans" ? "Largemouth bass" : base.common || old.common,
      // what publishers said under the old name still tells where the fish stands
      standing: sure(base) ? base.standing : base.standing === "wild" || base.standing === "maybe" ? (old.standing === "introduced" ? "introduced" : base.standing) : base.standing,
      why: sure(base) ? base.why : old.standing === "introduced" && base.standing !== "introduced" ? old.why : base.why,
      joined: [...base.joined, { name: old.name, key: old.key, count: old.count, first: old.first, last: old.last }], note: r.note };
    out = out.filter((s) => s !== old && s !== now).concat(merged);
  }
  return out;
}

/** Pairs that may be one fish under two names: same genus and everyday name, one series of records ending about when the
 *  other starts. Said as a question, never joined. */
export function maybeRenamed(rows: LifeSpecies[]): [LifeSpecies, LifeSpecies][] {
  const out: [LifeSpecies, LifeSpecies][] = [];
  const plain = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");
  for (const a of rows) for (const b of rows) {
    if (a === b || !a.common || a.name.split(" ")[0] !== b.name.split(" ")[0] || plain(a.common) !== plain(b.common)) continue;
    if (a.last && b.first && a.last < b.last && Math.abs(b.first - a.last) <= 15 && a.first < b.first) out.push([a, b]);
  }
  return out;
}

// --- one basin -------------------------------------------------------------------------------------------

export interface MapList { id: string; title: string; entry: any; } // entry: the map's own file for the basin

export interface RiverLife {
  species: LifeSpecies[]; // most records first
  records: number; // every record, also those not named to species
  maps: number; // maps with records here
  countries: Record<string, number>;
  years: Record<string, number>; // records per year
  minYear: number;
  maxYear: number;
  guessed?: any[]; // the lists that records known only by country were taken out of (guessedplaces.ts)
}

const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

/** Several maps' files (and, for a whole river, several basins') as one list. */
export function mergeLife(lists: MapList[], lite: any, hybasId: string, lon: number, lat: number, published: any = null, codes: string[] = []): RiverLife {
  const countries: Record<string, number> = {};
  const years: Record<string, number> = {};
  const raw = new Map<string, RawSpecies & { map: string }>();
  let records = 0;
  const maps = new Set<string>();
  // the watch list repeats other maps' records: it only adds species that no other map has, and no totals
  const ordered = [...lists].sort((a, b) => Number(a.id === "invasive-watch") - Number(b.id === "invasive-watch"));
  const fromMaps = new Map<string, string>();
  for (const l of ordered) {
    const e = l.entry;
    if (!e || LIFE_SKIP.has(l.id)) continue;
    const watch = l.id === "invasive-watch";
    const n = num(e.basin && e.basin.occurrence_count);
    if (!watch && n) {
      maps.add(l.id);
      records += n;
      for (const [c, k] of Object.entries(e.countries || {})) countries[c] = (countries[c] || 0) + num(k);
      for (const [y, k] of Object.entries(e.temporal_histogram || {})) years[y] = (years[y] || 0) + num(k);
    }
    for (const s of e.species || []) {
      const key = String(s.taxonKey);
      const by = fromMaps.get(key);
      if (by && by !== l.id) continue; // on another map already
      const had = raw.get(key);
      if (!had) { raw.set(key, { ...s, est: s.est ? { ...s.est } : undefined, map: l.id }); fromMaps.set(key, l.id); if (watch) records += num(s.count); continue; }
      // the same map's list for another basin of the same river
      had.count = num(had.count) + num(s.count);
      had.far = num(had.far) + num(s.far);
      if (num(s.firstYear)) had.firstYear = had.firstYear ? Math.min(had.firstYear, num(s.firstYear)) : num(s.firstYear);
      if (num(s.lastYear)) had.lastYear = Math.max(num(had.lastYear), num(s.lastYear));
      if (s.est) { had.est = had.est || {}; for (const [k, v] of Object.entries(s.est)) had.est[k] = num(had.est[k]) + num(v); }
      if (watch) records += num(s.count);
    }
  }
  const pfaf = String(lists.find((l) => l.entry?.basin?.pfaf_id)?.entry.basin.pfaf_id || "");
  const places = codes.length ? codes : [...new Set(lists.map((l) => String(l.entry?.basin?.pfaf_id || "")).filter(Boolean))];
  const all = Object.values(countries).reduce((a, b) => a + b, 0);
  const here = Object.keys(countries).filter((c) => countries[c] >= all * 0.05);
  let species = [...raw.values()].map((s): LifeSpecies => {
    const extra = liteOf(lite, String(s.taxonKey));
    const puffer = String(s.scientificName).startsWith("Pao "); // the Catalogue of Life key of these pufferfishes says Cyprinidae
    return { key: String(s.taxonKey), name: String(s.scientificName), common: extra.common, family: puffer ? "Tetraodontidae" : String(s.family || ""), group: puffer ? "otherfish" : groupOf(s.map, String(s.family || "")),
      iucn: String(s.iucnRedListCategory || "NE"), count: num(s.count), first: num(s.firstYear), last: num(s.lastYear), map: s.map, joined: [], note: "",
      ...standAs(standingOf(s, hybasId, here, extra.griis, extra.away, pfaf, extra.sea, saidOf(published, String(s.scientificName), places, here))) };
  });
  species = joinRenamed(species, hybasId, lon, lat).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  const ys = Object.keys(years).map(Number).filter((y) => y > 0);
  return { species, records, maps: maps.size, countries, years, minYear: ys.length ? Math.min(...ys) : 0, maxYear: ys.length ? Math.max(...ys) : 0, guessed: lists.map((l) => l.entry).filter((e) => e?.guessed) };
}

export function countStandings(species: LifeSpecies[]): Record<Standing, number> {
  const out: Record<Standing, number> = { wild: 0, introduced: 0, maybe: 0, sea: 0, doubtful: 0 };
  for (const s of species) out[s.standing]++;
  return out;
}

/** 2027-01-02: why the estimate of species unseen counts fewer records than the page: by reason, with numbers that add up. */
export function recordsLeftOut(life: RiverLife, used: number): string {
  const total = life.records, sum = (is: Standing) => life.species.filter((s) => s.standing === is).reduce((a, s) => a + s.count, 0);
  if (!used || total <= used) return "";
  const doubtful = sum("doubtful"), sea = sum("sea"), rest = total - used - doubtful - sea;
  const n = (x: number, what: string) => (x > 0 ? [`${x.toLocaleString("en-US")} ${what}`] : []);
  const why = [...n(doubtful, "of uncertain species"), ...n(sea, "of species of the sea or of river mouths"), ...n(rest, "not named to a species")];
  return rest < 0 || !why.length ? "" : `The page counts ${counted(total, "record")}. Left out of this estimate: ${why.length > 1 ? `${why.slice(0, -1).join(", ")} and ${why[why.length - 1]}` : why[0]}.`;
}

/** Species of each label, "wild" being both kinds of native. */
export function countLabels(species: LifeSpecies[]): Record<StandingChoice, number> {
  const out = { ...countStandings(species), native: 0, presumed: 0 };
  for (const s of species) if (s.standing === "wild") out[labelId(s) as "native" | "presumed"]++;
  return out;
}

/** Counted among the river's species: neither doubtful nor a fish of the sea. */
export const counts = (s: { standing: Standing }) => s.standing !== "doubtful" && s.standing !== "sea";

export { NOT_FISH_GROUPS }; // one list for the whole site: animals.ts
/** What the species that are no fishes are, here: "mussels", "crayfish and mussels". */
export function notFishWords(species: LifeSpecies[]): string {
  const here = new Set(species.filter(counts).map((s) => s.group));
  return list(OTHER_ANIMALS.filter((a) => here.has(a.id)).map((a) => a.many));
}

export const THREATENED = new Set(["CR", "EN", "VU"]);
/** Wild only by records far from all others of its kind: listed, but not counted as threatened, extinct or gone quiet. */
export const unsure = (s: LifeSpecies) => s.why.endsWith(FAR_NOTE);
export const atRisk = (s: LifeSpecies) => s.standing === "wild" && THREATENED.has(s.iucn) && !unsure(s);
/** 2026-12-25: a basin's threatened species, the same way in the report panel, the full report and the card: wild here, and
 *  the rest (introduced, perhaps introduced, or wild by far-off records only). `keys`: the species counted. */
export function threatSplit(rows: { key: string; iucn: string }[], life: LifeSpecies[] | null): { wild: number; other: number } {
  const wild = new Set((life || []).filter(atRisk).flatMap((s) => [s.key, ...s.joined.map((j) => j.key)]));
  const all = rows.filter((r) => THREATENED.has(r.iucn));
  const n = life ? all.filter((r) => wild.has(r.key)).length : all.length;
  return { wild: n, other: all.length - n };
}
export const threatText = (t: { wild: number; other: number }): string => (t.other ? `${t.wild} native · ${t.other} introduced or uncertain` : `${t.wild} native`);
export const EXTINCT = new Set(["EX", "EW"]);

/** The groups present, with how many species each has here (doubtful ones and sea fishes left out). */
export function groupsHere(species: LifeSpecies[]): { id: string; name: string; n: number }[] {
  return LIFE_GROUPS.map((g) => ({ id: g.id, name: g.name, n: species.filter((s) => s.group === g.id && counts(s)).length })).filter((g) => g.n);
}

const list = (parts: string[]) => (parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`);

/** The river in a sentence or two: what counts, then what was set aside. */
export function lifeSummary(life: RiverLife): string {
  return lifeSaid(life).filter(Boolean).join(" ");
}

/** The same in two parts: how many live here, then what is at risk and what was set aside. */
export function lifeSaid(life: RiverLife): [string, string] {
  const c = countLabels(life.species);
  const counted = life.species.length - c.doubtful - c.sea;
  if (!counted) return ["No species recorded here on any of our maps. That usually means nobody has surveyed or published here, not that nothing lives here.", ""];
  const parts = [c.native ? `${c.native.toLocaleString("en-US")} documented native` : "", c.presumed ? `${c.presumed.toLocaleString("en-US")} presumed native` : "", c.introduced ? `${c.introduced.toLocaleString("en-US")} introduced` : "", c.maybe ? `${c.maybe.toLocaleString("en-US")} possibly introduced` : ""].filter(Boolean);
  const threatened = life.species.filter(atRisk).length;
  const gone = life.species.filter((s) => counts(s) && !unsure(s) && EXTINCT.has(s.iucn)).length;
  const fishes = life.species.filter((s) => counts(s) && !NOT_FISH_GROUPS.has(s.group)).length;
  const kinds = fishes < counted ? ` (${fishes.toLocaleString("en-US")} ${fishes === 1 ? "fish" : "fishes"}; the rest are ${notFishWords(life.species)})` : "";
  return [`${counted.toLocaleString("en-US")} species recorded${kinds}: ${list(parts)}.`, [
    threatened ? `${threatened} of the native ones ${threatened === 1 ? "is" : "are"} threatened with extinction worldwide.` : "",
    gone ? `${gone} ${gone === 1 ? "is" : "are"} now extinct.` : "",
    c.doubtful ? `${c.doubtful} more ${c.doubtful === 1 ? "is an uncertain record" : "are uncertain records"} and not counted.` : "",
    c.sea ? `${c.sea} ${c.sea === 1 ? "fish" : "fishes"} of the sea or of river mouths ${c.sea === 1 ? "is" : "are"} not counted either.`.replace(c.doubtful ? "" : " either", "") : ""].filter(Boolean).join(" ")];
}

// --- through time ----------------------------------------------------------------------------------------

export interface TimeStory {
  quiet: LifeSpecies[]; // native species with no record for a long time, longest first
  arrived: LifeSpecies[]; // first recorded lately, newest first
  since: number; // "lately" starts here
  quietBefore: number;
}

/** Two lists people ask for. `quiet`: wild species whose last record is QUIET years before this year, extinct ones apart. `arrived`:
 *  introduced species (surely or perhaps) first recorded in the last NEW years. Neither proves a loss or an arrival. */
export const QUIET = 40;
export const NEW = 30;
export function timeStory(life: RiverLife, now = new Date().getFullYear()): TimeStory {
  const quietBefore = now - QUIET;
  const since = now - NEW;
  const quiet = life.species.filter((s) => s.last && s.last <= quietBefore && s.standing === "wild" && !unsure(s) && !EXTINCT.has(s.iucn)).sort((a, b) => a.last - b.last || b.count - a.count);
  const arrived = life.species.filter((s) => s.first && s.first >= since && (s.standing === "introduced" || s.standing === "maybe")).sort((a, b) => b.first - a.first || b.count - a.count);
  return { quiet, arrived, since, quietBefore };
}

/** Records per decade, gaps included: [[1890, 12], [1900, 0], …]. */
export function perDecade(years: Record<string, number>): [number, number][] {
  const m = new Map<number, number>();
  for (const [y, n] of Object.entries(years)) { const d = Math.floor(Number(y) / 10) * 10; if (d > 0) m.set(d, (m.get(d) || 0) + num(n)); }
  if (!m.size) return [];
  const out: [number, number][] = [];
  for (let d = Math.min(...m.keys()); d <= Math.max(...m.keys()); d += 10) out.push([d, m.get(d) || 0]);
  return out;
}

/** Whether a species' records span a year: known by then, and not yet silent. */
export function knownIn(s: LifeSpecies, year: number): "before" | "during" | "after" | "undated" {
  if (!s.first) return "undated";
  return year < s.first ? "before" : year > s.last ? "after" : "during";
}

export function yearsText(s: { first: number; last: number }): string {
  return !s.first ? "no date" : s.first === s.last ? String(s.first) : `${s.first}–${s.last}`;
}

/** 2026-12-25: for the page of a species whose name was split, over the whole world: what the name stood for before. */
export function splitNameNote(name: string): string {
  const r = RENAMES.find((x) => x.since > 0 && (x.from === name || x.to === name));
  if (!r) return "";
  return `${r.note.split(" Records under both names here")[0]} Records keep the name they were published with, so many shown under ${r.from} may be of ${r.to}. The lists of a river join the two.`;
}
