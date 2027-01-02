// 2026-12-25: "cichlids in Mexico" (owner): a group of fishes and a place in one line, answered with a map of just those
// records. Used by the header search (app.ts), the opening question (riverask.ts) and the pages without a map
// (pagesearch.ts). The answer is an ordinary link, taxon= and pl=, so it can be shared. Every answer is counted in the
// map's own countries.json or states.json first: a map is never offered without saying what is on it.
// Tests: tests/groupplace.test.mts.
import { mergePlaces, placeInSentence } from "./countrymulti.ts";
import { rankHits, sureHit } from "./crosssearch.ts";
import { fold } from "./globalsearch.ts";
import type { GsItem } from "./globalsearch.ts";
import { encodeView } from "./viewstate.ts";

export interface Taxon { kind: string; label: string }
export interface Group { dataset: string; label: string; taxa: Taxon[]; mapTitle: string; italic?: boolean } // no taxa: the whole map
export interface Place { codes: string[]; label: string; region?: boolean }
export interface Split { group: string; place: string; said: boolean } // said: with "in", "from", "of" ...

export interface RiverHit { id: string; label: string; detail: string; url?: string }

/** What the search reads. `places`: a map's countries.json, with its states.json merged in when asked for. */
export interface Sources {
  datasets: { id: string; title: string; theme?: string }[];
  indexes: { id: string; title: string; entries: any[] }[];
  places: (id: string, states: boolean) => Promise<any>;
  country: (code: string) => string;
  search: (entries: any[], query: string, limit: number) => any[]; // explore.searchTaxa
  /** Rivers and lakes of that name with records on a map; dataset "": on any map, with the address of the river's own page. */
  rivers?: (place: string, dataset: string) => RiverHit[] | Promise<RiverHit[]>;
}

export interface Found { items: GsItem[]; note: string; said: boolean }

// --- places -------------------------------------------------------------------------------------------------------

const ISO = ("AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ "
  + "DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ "
  + "LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA "
  + "RE RO RS RU RW SA SB SC SD SE SG SH SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW").split(" ");

/** Other names of countries, and their adjectives ("Mexican cichlids"). Folded: lower case, no accents. */
const ALSO: Record<string, string> = {
  US: "usa|us|u s|u s a|united states of america|the states", GB: "uk|u k|great britain|britain|british", CD: "drc|dr congo|democratic republic of congo|democratic republic of the congo|congo kinshasa|zaire",
  CG: "republic of congo|republic of the congo|congo brazzaville", CI: "ivory coast|cote d ivoire|ivorian", MM: "burma|burmese|myanmar", CZ: "czech republic|czech", TR: "turkey|turkiye|turkish", CV: "cape verde",
  SZ: "swaziland", MK: "macedonia", TL: "east timor", KR: "south korea|korea", KP: "north korea", LA: "laos", VN: "vietnam|viet nam|vietnamese", RU: "russia|russian", BO: "bolivia|bolivian", VE: "venezuela|venezuelan",
  TZ: "tanzania|tanzanian", IR: "iran|iranian", SY: "syria|syrian", NL: "holland|dutch", GF: "french guiana", TT: "trinidad|tobago", HK: "hong kong", MO: "macau|macao", PS: "palestine", FM: "micronesia", VA: "vatican",
  MX: "mexican|mejico", BR: "brazilian|brasil", CO: "colombian|columbia", PE: "peruvian", EC: "ecuadorian", AR: "argentine|argentinian", UY: "uruguayan", PY: "paraguayan", CL: "chilean", GY: "guyanese", SR: "surinamese",
  GT: "guatemalan", HN: "honduran", NI: "nicaraguan", CR: "costa rican", PA: "panamanian", CU: "cuban", SV: "salvadoran", BZ: "belizean", CA: "canadian", AU: "australian", NZ: "new zealander", PG: "papua new guinean",
  IN: "indian", CN: "chinese", JP: "japanese", TH: "thai", ID: "indonesian", MY: "malaysian", LK: "sri lankan", PH: "philippine", KH: "cambodian", BD: "bangladeshi", NP: "nepalese|nepali", PK: "pakistani", IL: "israeli",
  NG: "nigerian", CM: "cameroonian", GA: "gabonese", GH: "ghanaian", KE: "kenyan", UG: "ugandan", ZM: "zambian", ZW: "zimbabwean", MW: "malawian", MZ: "mozambican", MG: "malagasy|madagascan", ZA: "south african",
  AO: "angolan", ET: "ethiopian", EG: "egyptian", MA: "moroccan", GN: "guinean", SL: "sierra leonean", LR: "liberian", SN: "senegalese", FR: "french", DE: "german", ES: "spanish", PT: "portuguese", IT: "italian",
  GR: "greek", PL: "polish", HU: "hungarian", RO: "romanian", BG: "bulgarian", HR: "croatian", RS: "serbian", UA: "ukrainian", SE: "swedish", NO: "norwegian", FI: "finnish", DK: "danish", IE: "irish", CH: "swiss", AT: "austrian",
};

/** Parts of the world, by the UN's list (M49), as the maps' own continents are. `continent`: every country a map files there. */
export const REGIONS: { name: string; also: string; continent?: string; codes?: string }[] = [
  { name: "Africa", also: "african", continent: "AF" },
  { name: "Asia", also: "asian", continent: "AS" },
  { name: "Europe", also: "european", continent: "EU" },
  { name: "Oceania", also: "australasia|pacific islands", continent: "OC" },
  { name: "South America", also: "south american|s america", continent: "SA" },
  { name: "North and Central America", also: "north america|north american|n america", continent: "NA" },
  { name: "Central America", also: "central american|middle america", codes: "BZ CR GT HN NI PA SV" },
  { name: "Caribbean", also: "west indies|antilles", codes: "AG AI AW BB BL BQ BS CU CW DM DO GD GP HT JM KN KY LC MF MQ MS PR SX TC TT VC VG VI" },
  { name: "West Africa", also: "western africa|west african", codes: "BF BJ CI CV GH GM GN GW LR ML MR NE NG SH SL SN TG" },
  { name: "Central Africa", also: "middle africa|central african", codes: "AO CD CF CG CM GA GQ ST TD" },
  { name: "East Africa", also: "eastern africa|east african", codes: "BI DJ ER ET KE KM MG MU MW MZ RE RW SC SO SS TZ UG YT ZM ZW" },
  { name: "Southern Africa", also: "", codes: "BW LS NA SZ ZA" },
  { name: "North Africa", also: "northern africa|north african", codes: "DZ EG EH LY MA SD TN" },
  { name: "Southeast Asia", also: "south east asia|southeast asian|south eastern asia", codes: "BN ID KH LA MM MY PH SG TH TL VN" },
  { name: "South Asia", also: "southern asia|indian subcontinent", codes: "AF BD BT IN IR LK MV NP PK" },
];

const US_STATES = ("AL Alabama|AK Alaska|AZ Arizona|AR Arkansas|CA California|CO Colorado|CT Connecticut|DE Delaware|FL Florida|GA Georgia|HI Hawaii|ID Idaho|IL Illinois|IN Indiana|IA Iowa|KS Kansas|KY Kentucky|LA Louisiana|ME Maine|"
  + "MD Maryland|MA Massachusetts|MI Michigan|MN Minnesota|MS Mississippi|MO Missouri|MT Montana|NE Nebraska|NV Nevada|NH New Hampshire|NJ New Jersey|NM New Mexico|NY New York|NC North Carolina|ND North Dakota|OH Ohio|OK Oklahoma|OR Oregon|PA Pennsylvania|"
  + "RI Rhode Island|SC South Carolina|SD South Dakota|TN Tennessee|TX Texas|UT Utah|VT Vermont|VA Virginia|WA Washington|WV West Virginia|WI Wisconsin|WY Wyoming").split("|").map((s) => ({ code: `US-${s.slice(0, 2)}`, name: s.slice(3) }));

const bare = (text: string) => fold(text).replace(/^(the|state of|province of) /, "").trim();

/** The codes of a region that a map has records in (without a map's list: those that are written here). */
export function regionCodes(r: { continent?: string; codes?: string }, doc: any): string[] {
  const rows: any[] = ((doc && doc.countries) || []).filter((c: any) => c && c.kind !== "state" && /^[A-Z]{2}$/.test(String(c.code)));
  if (r.continent) return rows.filter((c) => c.continent === r.continent).map((c) => String(c.code));
  const want = String(r.codes || "").split(" ");
  return doc ? want.filter((code) => rows.some((c) => c.code === code)) : want;
}

/** "Africa" for a place filter that holds every country of Africa the map has records in; "" when it is no region. */
export function regionNamed(codes: string[], doc: any): string {
  if (codes.length < 3 || !doc) return "";
  const r = REGIONS.find((x) => { const own = regionCodes(x, doc); return own.length === codes.length && own.every((c) => codes.includes(c)); });
  return r ? r.name : "";
}

/** "in the Caribbean", "in Africa". */
export const regionInSentence = (name: string) => (name === "Caribbean" ? `the ${name}` : name);

interface Named { code?: string; region?: (typeof REGIONS)[number]; name: string }

/** Countries and regions of that very name, or (whole = false) that begin with it. */
export function countriesNamed(text: string, country: (code: string) => string, whole: boolean): Named[] {
  const q = bare(text);
  if (q.length < 2) return [];
  const names = (code: string) => [fold(country(code)), ...(ALSO[code] || "").split("|").filter(Boolean)];
  const exact: Named[] = [
    ...REGIONS.filter((r) => [fold(r.name), ...r.also.split("|")].filter(Boolean).includes(q)).map((r) => ({ region: r, name: r.name })),
    ...ISO.filter((c) => names(c).some((n) => n.replace(/^the /, "") === q)).map((c) => ({ code: c, name: country(c) })),
  ];
  if (q === "congo" && !exact.length) exact.push({ code: "CD", name: country("CD") }, { code: "CG", name: country("CG") });
  if (exact.length || whole || q.length < 3) return exact;
  return [
    ...ISO.filter((c) => names(c).some((n) => n.startsWith(q))).map((c) => ({ code: c, name: country(c) })),
    ...REGIONS.filter((r) => fold(r.name).startsWith(q)).map((r) => ({ region: r, name: r.name })),
  ];
}

/** States and provinces of that name in a map's list, or that begin with it; "TX" for a US state. */
export function statesNamed(text: string, doc: any): any[] {
  const q = bare(text);
  const us = /^[a-z]{2}$/.test(q) ? `US-${q.toUpperCase()}` : "";
  if (q.length < 3 && !us) return [];
  const rows = ((doc && doc.countries) || []).filter((c: any) => c && c.kind === "state");
  const by = (a: any, b: any) => (b.occurrence_count || 0) - (a.occurrence_count || 0);
  const exact = rows.filter((c: any) => fold(c.name) === q || (us && c.code === us));
  return (exact.length || q.length < 3 ? exact : rows.filter((c: any) => fold(c.name).startsWith(q))).sort(by);
}

// --- the line typed -----------------------------------------------------------------------------------------------

const FILLER = /^(please |can you |show me |show |find me |find |search for |search |map of |a map of |map |maps of |where are |where do |what |which |list of |all |any |the |native and introduced |native |introduced |wild )+/;
const TAIL = /( (live|lives|living|found|occur|occurs|recorded|are|there|native|on a map|map|please))+$/;
const LINK = / (?:in|from|of|within|across|throughout|around|inside|at|near) /g;

/** The ways to read a line as a group and a place, the likeliest first. Without a word such as "in" both orders are tried,
 *  and only a place typed in full counts (findFiltered). */
export function splitQuery(query: string): Split[] {
  const text = fold(query).replace(FILLER, "").trim();
  const out: Split[] = [];
  const add = (group: string, place: string, said: boolean) => {
    const g = group.replace(FILLER, "").replace(TAIL, "").trim();
    const p = place.replace(TAIL, "").replace(/^(the|lakes and rivers of|rivers of|waters of) /, "").trim();
    if (g.length >= 3 && p.length >= 2 && !out.some((s) => s.group === g && s.place === p)) out.push({ group: g, place: p, said });
  };
  const links = [...` ${text} `.matchAll(LINK)].map((m) => ({ from: m.index! - 1, to: m.index! + m[0].length - 1 }));
  for (const l of links) if (l.from > 0) add(text.slice(0, l.from), text.slice(l.to), true);
  if (out.length) return out;
  const words = text.split(" ");
  if (/^(in|from|of|within|across|throughout|around|inside|at|near)$/.test(words[words.length - 1])) return []; // the place is still to be typed
  if (words.length < 2 || words.length > 6) return [];
  for (let i = 1; i < words.length; i++) {
    add(words.slice(0, i).join(" "), words.slice(i).join(" "), false);
    add(words.slice(i).join(" "), words.slice(0, i).join(" "), false);
  }
  return out;
}

// --- groups -------------------------------------------------------------------------------------------------------

/** Everyday words for groups that are part of a map, or that no map is named for: words, map, label, families and genera. */
export const GROUP_WORDS: [string, string, string, string][] = [
  ["tetra", "characiformes", "Tetras and relatives", "family:Acestrorhamphidae,family:Characidae,family:Stevardiidae,family:Alestidae"],
  ["piranha|pacu", "characiformes", "Piranhas and pacus", "family:Serrasalmidae"],
  ["hatchetfish", "characiformes", "Freshwater hatchetfishes", "family:Gasteropelecidae"],
  ["pencilfish", "characiformes", "Pencilfishes and relatives", "family:Lebiasinidae"],
  ["livebearer", "default", "Livebearers and relatives", "family:Poeciliidae,family:Goodeidae,family:Anablepidae"],
  ["goodeid|splitfin", "default", "Goodeids", "family:Goodeidae"],
  ["molly|mollies", "default", "Mollies, guppies and relatives (Poecilia)", "genus:Poecilia"],
  ["swordtail|platy|platies|platyfish", "default", "Swordtails and platies", "genus:Xiphophorus"],
  ["mosquitofish|gambusia", "default", "Mosquitofishes", "genus:Gambusia"],
  ["pupfish", "default", "Pupfishes", "family:Cyprinodontidae"],
  ["topminnow", "default", "Topminnows", "family:Fundulidae"],
  ["rivulus|rivulid|rivulins", "default", "Rivulids", "family:Rivulidae"],
  ["lyretail|aphyosemion", "default", "Aphyosemion", "genus:Aphyosemion"],
  ["pleco|plecostomus|armoured catfish|armored catfish|suckermouth catfish", "siluriformes", "Plecos and other suckermouth catfishes", "family:Loricariidae"],
  ["cory|corydoras|corys|cories", "siluriformes", "Corydoras and relatives", "family:Callichthyidae"],
  ["bullhead|north american catfish", "siluriformes", "Bullheads and other North American catfishes", "family:Ictaluridae"],
  ["darter", "percidae", "Darters", "genus:Etheostoma,genus:Percina,genus:Ammocrypta,genus:Nothonotus,genus:Crystallaria,genus:Allohistium"],
  ["perch|perches", "percidae", "Perches and darters", ""],
  ["black bass", "centrarchidae", "Black bass", "genus:Micropterus"],
  ["crappie", "centrarchidae", "Crappies", "genus:Pomoxis"],
  ["peacock bass", "cichlidae", "Peacock bass", "genus:Cichla"],
  ["tilapia", "cichlidae", "Tilapias", "genus:Oreochromis,genus:Coptodon,genus:Sarotherodon,genus:Tilapia,genus:Pelmatolapia"],
  ["discus", "cichlidae", "Discus", "genus:Symphysodon"],
  ["angelfish|freshwater angelfish", "cichlidae", "Freshwater angelfishes", "genus:Pterophyllum"],
  ["trout", "salmonidae", "Trout, salmon and charrs", "genus:Salmo,genus:Oncorhynchus,genus:Salvelinus"],
  ["salmon", "salmonidae", "Salmon and trout", "genus:Salmo,genus:Oncorhynchus"],
  ["char|charr", "salmonidae", "Charrs", "genus:Salvelinus"],
  ["whitefish", "salmonidae", "Whitefishes", "genus:Coregonus,genus:Prosopium,genus:Stenodus"],
  ["grayling", "salmonidae", "Graylings", "genus:Thymallus"],
  ["sturgeon", "ancient-fishes", "Sturgeons", "family:Acipenseridae"],
  ["paddlefish", "ancient-fishes", "Paddlefishes", "family:Polyodontidae"],
  ["gar", "ancient-fishes", "Gars", "family:Lepisosteidae"],
  ["bichir", "ancient-fishes", "Bichirs", "family:Polypteridae"],
  ["elephantfish|elephantnose|mormyrid", "ancient-fishes", "Elephantfishes", "family:Mormyridae"],
  ["arowana|bonytongue", "ancient-fishes", "Arowanas and bonytongues", "family:Osteoglossidae"],
  ["gourami|betta|bettas|fighting fish", "gouramis-snakeheads", "Gouramis and bettas", "family:Osphronemidae"],
  ["snakehead", "gouramis-snakeheads", "Snakeheads", "family:Channidae"],
  ["archerfish", "glassfishes", "Archerfishes", "family:Toxotidae"],
  ["ricefish|medaka", "ricefishes", "Ricefishes", "family:Adrianichthyidae"],
  ["cavefish", "percopsiformes", "Cavefishes", "family:Amblyopsidae"],
  ["spiny eel", "synbranchiformes", "Spiny eels", "family:Mastacembelidae"],
  ["swamp eel", "synbranchiformes", "Swamp eels", "family:Synbranchidae"],
  ["barb", "cyprinidae", "Barbs", "genus:Barbus,genus:Enteromius,genus:Puntius,genus:Pethia,genus:Barbodes,genus:Systomus"],
  ["danio", "cyprinidae", "Danios", "genus:Danio,genus:Devario"],
  ["rasbora", "cyprinidae", "Rasboras", "genus:Rasbora,genus:Trigonostigma,genus:Boraras"],
  ["botia|clown loach", "hillstream-loaches", "Botias", "family:Botiidae"],
  ["loach", "nemacheilidae", "Stone loaches", ""], ["loach", "cobitidae", "Spined loaches", ""], ["loach", "hillstream-loaches", "Botias and hillstream loaches", ""],
  ["eel", "anguillidae", "Freshwater eels", ""],
  ["mussel|clam|bivalve", "unionida", "Freshwater mussels", ""],
  ["crayfish|crawfish|crawdad|yabby|yabbies", "crayfish", "Freshwater crayfish", ""],
  ["stingray|ray|freshwater stingray", "potamotrygonidae", "River stingrays", ""], ["stingray|ray|freshwater stingray", "river-sharks", "Old World river stingrays", "family:Dasyatidae"],
  ["shrimp|freshwater shrimp|dwarf shrimp", "atyidae", "Freshwater shrimp", ""],
  ["fan shrimp|bamboo shrimp|wood shrimp", "atyidae", "Fan shrimp", "genus:Atya,genus:Atyopsis"],
  ["crocodilian", "crocodilians", "Crocodilians", ""],
  ["crocodile|croc", "crocodilians", "Crocodiles", "family:Crocodylidae"],
  ["alligator|gator", "crocodilians", "Alligators", "genus:Alligator"],
  ["caiman|cayman", "crocodilians", "Caimans", "genus:Caiman,genus:Melanosuchus,genus:Paleosuchus"],
  ["gharial|gavial", "crocodilians", "Gharials", "family:Gavialidae"],
  ["mammal|freshwater mammal|aquatic mammal", "freshwater-mammals", "Freshwater mammals", ""],
  ["river dolphin|dolphin|freshwater dolphin", "freshwater-mammals", "River dolphins", "genus:Inia,genus:Platanista,genus:Sotalia,genus:Lipotes"],
  ["manatee|sea cow", "freshwater-mammals", "Manatees", "genus:Trichechus"],
  ["otter|river otter", "freshwater-mammals", "Otters", "genus:Lutra,genus:Lontra,genus:Aonyx,genus:Lutrogale,genus:Hydrictis,genus:Pteronura"],
  ["beaver", "freshwater-mammals", "Beavers", "genus:Castor"],
  ["hippo|hippopotamus", "freshwater-mammals", "Hippopotamuses", "genus:Hippopotamus,genus:Choeropsis"],
  ["capybara", "freshwater-mammals", "Capybaras", "genus:Hydrochoerus"],
  ["desman", "freshwater-mammals", "Desmans", "genus:Desmana,genus:Galemys"],
  ["otter shrew", "freshwater-mammals", "Otter shrews", "genus:Potamogale,genus:Micropotamogale"],
  ["frog|dart frog|poison frog", "dendrobatidae", "Poison dart frogs", ""],
  ["killie|killi|toothcarp", "default", "Killifish", ""],
  ["pipefish", "pipefishes", "River and estuary pipefishes", ""],
  ["mullet", "mullets", "Mullets", ""],
  ["croaker", "river-croakers", "River croakers", ""],
  ["snook", "snooks-tarpons", "Snooks", "family:Centropomidae"],
  ["tarpon", "snooks-tarpons", "Tarpons", "family:Megalopidae"],
  ["flagtail|jungle perch", "snooks-tarpons", "Flagtails", "family:Kuhliidae"],
  ["leaffish|leaf fish", "leaffishes", "Leaffishes of South America and West Africa", ""],
  ["sole|tonguefish", "river-soles", "Freshwater soles", ""],
  ["flounder|flatfish", "river-flounders", "River flounders", ""], ["flounder|flatfish", "river-soles", "Freshwater soles", ""],
  ["anchovy", "river-anchovies", "River anchovies", "family:Engraulidae"],
  ["hardyhead|silverside", "hardyheads", "Hardyheads and river silversides", ""],
  ["ayu|sweetfish", "noodlefishes", "Ayu", "family:Plecoglossidae"],
  ["noodlefish|icefish", "noodlefishes", "Noodlefishes", "family:Salangidae"],
  ["sawfish", "river-sharks", "Sawfishes", "family:Pristidae"],
  ["shark|river shark", "river-sharks", "River sharks", "family:Carcharhinidae"],
  ["puffer", "pufferfishes", "Freshwater pufferfishes", ""],
  ["characin", "characiformes", "Characins", ""],
];

const FISH = /^(freshwater |native |wild |river )*(fish|fishes|freshwater life|aquatic life|life|species|species of fish)$/;
/** "fish in Mexico": every group, not one. */
export const everyFish = (group: string) => FISH.test(group);

/** One form for singular and plural: "catfishes", "catfish"; "loaches", "loach"; "guppies", "guppy". */
const one = (word: string) => fold(word).split(" ").map((w) => w.replace(/ies$/, "y").replace(/(sh|ch|x|ss)es$/, "$1").replace(/([^s])s$/, "$1")).join(" ");

/** Words the maps cannot answer by themselves: said beside the count, not passed over. */
const STANDING = /\b(native|introduced|wild)\b/;

/** The families and genera that an everyday word for a group stands for ("darter"), on the maps at hand; none for other lines. */
export function groupTaxa(text: string, maps: { id: string }[]): Taxon[] {
  const q = one(text);
  return q.length < 3 ? [] : GROUP_WORDS.filter(([words, map]) => maps.some((m) => m.id === map) && words.split("|").some((w) => one(w) === q))
    .flatMap(([, , , taxa]) => taxa.split(",").filter(Boolean).map((t) => ({ kind: t.split(":")[0], label: t.split(":")[1] })));
}

const plain = (title: string) => String(title || "").replace(/\s*\(.*$/, "").replace(/:.*$/, "").trim();
/** Copies kept for building, without a heading in the map menu, and the watch list, whose fishes have a map of their own. */
const offered = (d: { id: string; theme?: string }, all: any[]) => d.id === "default" || Boolean(d.theme) || !all.some((x) => x.theme);

/** The groups a word names: everyday words, maps by title, then families, genera and species. */
export function groupsNamed(text: string, src: Pick<Sources, "datasets" | "indexes" | "search">, limit = 3): Group[] {
  const q = one(text);
  const maps = src.datasets.filter((d) => offered(d, src.datasets));
  const titleOf = (id: string) => plain(maps.find((d) => d.id === id)?.title || "");
  const parse = (s: string): Taxon[] => s.split(",").filter(Boolean).map((t) => ({ kind: t.split(":")[0], label: t.split(":")[1] }));
  const out: Group[] = GROUP_WORDS.filter(([words, map]) => titleOf(map) && words.split("|").some((w) => one(w) === q))
    .map(([, dataset, label, taxa]) => ({ dataset, label, taxa: parse(taxa), mapTitle: titleOf(dataset) }));
  if (!out.length) {
    const words = q.split(" ");
    for (const d of maps) {
      if (d.id === "invasive-watch") continue;
      const own = one(plain(d.title)).split(" ");
      // every word of the group in the map's own name: "perch" for Perches and darters, "cichlid"; not half a word
      const family = /\(([A-Z][a-z]+)\)/.exec(d.title)?.[1]; // "Cichlidae": the map, with its records named to family only
      if (words.every((w) => own.includes(w)) || (family && fold(family) === fold(text))) out.push({ dataset: d.id, label: plain(d.title), taxa: [], mapTitle: plain(d.title) });
    }
  }
  if (out.length) return out.slice(0, limit);
  const order = [...src.indexes].filter((g) => maps.some((d) => d.id === g.id)).sort((a, b) => Number(a.id === "invasive-watch") - Number(b.id === "invasive-watch"));
  const seen = new Set<string>();
  const hits: any[] = [];
  for (const words of new Set([fold(text), q])) {
    for (const g of order) for (const h of src.search(g.entries, words, 6)) if (!h.hint && sureHit(h, words)) hits.push({ ...h, dataset: g.id, mapTitle: titleOf(g.id) });
    const exact = hits.filter((h) => fold(h.label) === fold(words)); // "guppy", not the trade's names for its strains as well
    if (hits.length) return rankHits(exact.length ? exact : hits, words).filter((h) => { const k = (h.speciesKeys || []).map(String).sort().join() || fold(h.label); return !seen.has(k) && Boolean(seen.add(k)); }).slice(0, limit)
      .map((h) => ({ dataset: h.dataset, label: h.label.charAt(0).toUpperCase() + h.label.slice(1), taxa: [{ kind: h.kind, label: h.label }], mapTitle: h.mapTitle, italic: ["genus", "species", "synonym", "subspecies"].includes(h.kind) }));
  }
  return [];
}

// --- the answer ---------------------------------------------------------------------------------------------------

/** Records and species of a group in a place, by a map's own list; null without the list. */
export function countIn(doc: any, codes: string[], keys: Set<string> | null): { species: number; records: number } | null {
  if (!doc || !Array.isArray(doc.countries)) return null;
  const species = new Set<string>();
  let records = 0;
  for (const c of doc.countries) {
    if (!c || !codes.includes(c.code)) continue;
    if (!keys) records += Number(c.occurrence_count) || 0;
    for (const s of c.species || []) {
      if (keys && !keys.has(String(s.key))) continue;
      species.add(String(s.key));
      if (keys) records += Number(s.count) || 0;
    }
  }
  return { species: species.size, records };
}

const num = (n: number) => n.toLocaleString("en-US");
const many = (n: number, what: string, more = `${what}s`) => `${num(n)} ${n === 1 ? what : more}`;

/** The address of a group in a place. */
export function filteredUrl(g: Group, codes: string[], river = ""): string {
  const q = encodeView({ dataset: g.dataset === "default" ? undefined : g.dataset, taxon: g.taxa[0], moreTaxa: g.taxa.slice(1), groupLabel: g.taxa.length > 1 ? g.label : undefined, place: codes, river });
  return `/?${q || "map=1"}`;
}

/** Is the line worth asking about: with "in" or the like, or with a country, region or US state typed in full? */
/** /place, every fish of a country, a state or a part of the world (place.ts). */
export const placePageUrl = (codes: string[], region = "") => `/place?in=${region ? fold(region).replace(/ /g, "-") : codes.join(",")}`;

/** "santa ana river ca", "santa ana, california": the river, and the state or country that says which one is meant. */
export function riverAndWhere(place: string, country: (code: string) => string): { river: string; where: string[]; code: string } | null {
  const words = fold(place).split(" ");
  for (let n = Math.min(3, words.length - 1); n > 0; n--) {
    const tail = words.slice(-n).join(" ").replace(/^(in|of) /, ""), river = words.slice(0, -n).join(" ").replace(/ (in|of)$/, "");
    if (river.length < 3) continue;
    const state = US_STATES.find((s) => fold(s.name) === tail || fold(s.code.slice(3)) === tail);
    if (state) return { river, where: [state.code.slice(3), state.name], code: state.code };
    const named = tail.length < 3 ? undefined : countriesNamed(tail, country, true).find((c) => c.code);
    if (named) return { river, where: [country(named.code!)], code: named.code! };
  }
  return null;
}

/** The rivers of that name; with a state or country behind it, those there first and alone if there are any. */
async function riversOf(place: string, dataset: string, src: Sources): Promise<RiverHit[]> {
  const plain = await src.rivers!(place, dataset);
  if (plain.length) return plain;
  const said = riverAndWhere(place, src.country);
  if (!said) return [];
  const hits = await src.rivers!(said.river, dataset);
  const there = hits.filter((h) => said.where.some((w) => (w.length === 2 ? new RegExp(`\\b${w}\\b`) : new RegExp(`\\b${w}\\b`, "i")).test(`${h.label} · ${h.detail}`)));
  return there.length ? there : hits;
}

const WATER = / (river|rivers|creek|lake|basin|watershed)$|^(lake|river|rio|lago) /; // "santa ana river fishes" needs no "of"

export function mayBeFiltered(query: string, country: (code: string) => string): { said: boolean; splits: Split[] } | null {
  const splits = splitQuery(query);
  if (!splits.length) return null;
  if (splits[0].said) return { said: true, splits };
  const water = splits.filter((s) => everyFish(s.group) && WATER.test(s.place));
  if (water.length) return { said: true, splits: water };
  const named = splits.filter((s) => countriesNamed(s.place, country, true).length || US_STATES.some((x) => fold(x.name) === bare(s.place)));
  return named.length ? { said: false, splits: named } : null;
}

const speciesKeys = (g: Group, src: Sources): Set<string> | null => {
  if (!g.taxa.length) return null;
  const entries: any[] = src.indexes.find((x) => x.id === g.dataset)?.entries || [];
  return new Set(g.taxa.flatMap((t) => (entries.find((e) => e.kind === t.kind && e.label === t.label)?.speciesKeys || []).map(String)));
};

/** Maps of a group in a place for a line such as "cichlids in Mexico", at most `limit`; a note when there is nothing to show. */
/** "Fish in Mexico", "fishes of the Santa Ana River": the pages that hold every map's fishes there. */
async function everyFishOf(place: string, src: Sources): Promise<GsItem[]> {
  const item = (label: string, detail: string, url: string): GsItem => ({ group: "filtered", label, detail, act: { type: "url", url } });
  const page = "every group on one page: killifishes, cichlids, catfishes and the rest";
  const exact = countriesNamed(place, src.country, true);
  const named = exact.length ? exact : countriesNamed(place, src.country, false).slice(0, 3); // not typed to its end
  const items = named.map((n) => item(`All fishes in ${n.region ? regionInSentence(n.name) : placeInSentence(n.name)}`, page, placePageUrl([n.code || ""], n.region ? n.name : "")));
  const states: any[] = US_STATES.filter((x) => fold(x.name) === bare(place)).map((x) => ({ ...x, country: "US" }));
  if (!states.length && !exact.length) { // the states of the world, from the maps that reach most of them
    const docs = await Promise.all(["default", "cyprinidae", "salmonidae"].map((id) => src.places(id, true).catch(() => null)));
    for (const x of docs.flatMap((d) => statesNamed(place, d))) if (!states.some((y) => y.code === x.code)) states.push(x);
  }
  const whole = states.filter((x) => fold(x.name) === bare(place));
  items.push(...(whole.length ? whole : states).slice(0, 4).map((x) => item(`All fishes in ${x.name}, ${src.country(x.country)}`, page, placePageUrl([String(x.code)]))));
  if (exact.length || !src.rivers || place.length < 4 || (whole.length && US_STATES.some((x) => x.code === whole[0].code))) return items;
  const rivers = (await riversOf(place, "", src)).filter((h) => h.url).slice(0, 4).map((h) => item(`All fishes: ${h.label}`, /^look /.test(h.detail) ? h.detail : `every fish recorded there · ${h.detail}`, h.url!));
  // "the Amazon" is the river before the states of Amazonas; "mex" is Mexico before a river that begins so
  const river = WATER.test(place) || (!whole.length && rivers.some((h) => fold(h.label).startsWith(`all fishes ${bare(place)}`) && ` ${fold(h.label)} `.includes(` ${bare(place)} `)));
  return river && rivers.length ? [...rivers, ...(WATER.test(place) ? [] : items)] : [...items, ...rivers];
}

export async function findFiltered(query: string, src: Sources, limit = 4): Promise<Found | null> {
  const asked = mayBeFiltered(query, src.country);
  if (!asked) return null;
  let note = "";
  const together = STANDING.test(fold(query)) ? " · native and introduced together" : "";
  for (const s of asked.splits) {
    const all = everyFish(s.group);
    const groups: Group[] = all ? [] : groupsNamed(s.group, src);
    if (!groups.length && !all) {
      if (asked.said) note ||= `No group of fishes called “${s.group}” on these maps. Try a family, such as Cichlidae, or a species.`;
      continue;
    }
    if (all) {
      const items = await everyFishOf(s.place, src);
      if (items.length) return { items: items.slice(0, limit), note: "", said: asked.said };
      if (asked.said && s.place.length >= 4) note ||= `No country, state${src.rivers ? ", river" : ""} or part of the world called “${s.place}” with records of fishes.`;
      continue;
    }
    const items: GsItem[] = [];
    const none: string[] = [];
    const exact = countriesNamed(s.place, src.country, true);
    const named = exact.length || !asked.said ? exact : countriesNamed(s.place, src.country, false);
    // Georgia is both; a name not typed to its end may be either
    const states = !exact.length || bare(s.place) === "georgia" || US_STATES.some((x) => fold(x.name) === bare(s.place));
    const per = await Promise.all(groups.map(async (g) => ({ g, doc: await src.places(g.dataset, states).catch(() => null) })));
    for (const { g, doc } of per) {
      const keys = speciesKeys(g, src);
      const places: Place[] = named.map((n) => (n.region ? { codes: regionCodes(n.region, doc), label: regionInSentence(n.name), region: true } : { codes: [n.code!], label: placeInSentence(n.name) }));
      if (states) places.push(...statesNamed(s.place, doc).filter((x: any) => exact.length || !named.some((n) => fold(n.name) === fold(x.name))).slice(0, 4).map((x: any) => ({ codes: [String(x.code)], label: `${x.name}, ${src.country(x.country)}` })));
      for (const p of places) {
        const label = `${g.label} in ${p.label}`;
        const n = countIn(doc, p.codes, keys);
        if (!n) continue; // the map's list could not be read: nothing is promised
        if (!n.records) { none.push(label); continue; }
        const counts = [n.species ? many(n.species, "species", "species") : "", many(n.records, "record")].filter(Boolean).join(", ");
        items.push({ group: "filtered", label, italic: false, detail: `${counts}${g.mapTitle && g.mapTitle !== g.label ? ` · on the map ${g.mapTitle}` : ""}${together}`,
          act: { type: "filtered", dataset: g.dataset, taxa: g.taxa, label: g.taxa.length > 1 ? g.label : "", codes: p.codes, records: n.records, url: filteredUrl(g, p.codes) } });
      }
      // "Rio Negro" is a department of Uruguay and a river of the Amazon: both
      if (!named.length && (!places.length || statesNamed(s.place, doc).some((x: any) => fold(x.name) === bare(s.place))) && asked.said && s.place.length >= 4 && src.rivers) {
        for (const r of (await riversOf(s.place, g.dataset, src)).filter((h) => !places.length || fold(h.label).includes(bare(s.place))).slice(0, 3)) {
          items.push({ group: "filtered", label: `${g.label}: ${r.label}`, detail: r.detail, act: { type: "url", url: filteredUrl(g, [], r.id) } });
        }
      }
    }
    if (items.length) {
      // the place typed in full first, as listed; of places that only begin so, the one with the most records
      if (!exact.length && !items.some((i) => i.act.type === "url")) items.sort((a, b) => (b.act.records || 0) - (a.act.records || 0));
      return { items: items.slice(0, limit), note: "", said: asked.said };
    }
    if (!none.length && asked.said && s.place.length >= 4) note ||= `No country, state${src.rivers ? ", river" : ""} or part of the world called “${s.place}” with records of ${groups[0].taxa.length === 1 ? groups[0].label : groups[0].label.toLowerCase()}.`;
    if (none.length) note = `No records of ${groups[0].italic ? none[0] : none[0].charAt(0).toLowerCase() + none[0].slice(1)}.`;
  }
  return asked.said && note ? { items: [], note, said: true } : null;
}

/** The lists the search counts in, for a page that has only the catalogue: each map's files are read once. */
export function placesReader(manifestOf: (id: string) => Promise<any>, read: (path: string) => Promise<any>): (id: string, states: boolean) => Promise<any> {
  const kept = new Map<string, Promise<any>>();
  const once = (key: string, make: () => Promise<any>) => {
    let p = kept.get(key);
    if (!p) { p = make(); kept.set(key, p); p.then((v) => { if (!v) kept.delete(key); }, () => kept.delete(key)); }
    return p;
  };
  const file = (id: string, layer: string) => once(`${id} ${layer}`, async () => {
    const man = await manifestOf(id);
    const path = man && man.layers && man.layers[layer] && man.layers[layer].path;
    return path ? read(String(path)) : null;
  });
  return async (id, states) => {
    const [countries, more] = await Promise.all([file(id, "countries"), states ? file(id, "states").catch(() => null) : null]);
    return more ? once(`${id} both`, async () => mergePlaces(countries, more)) : countries;
  };
}
