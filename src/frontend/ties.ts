// 2027-01-01: how a mammal of our map is tied to fresh water, and what that means for the site's tools. A fish lives in the river
// it was caught in; a capybara's record may stand in a pasture, an otter's on a sea shore. So no record of these animals is called
// freshwater habitat, and a tool that follows the river only is limited, or left out, for an animal that walks over the divide.
// No tool asks for a map's id: it asks toolUse(), and a species without an entry here (every fish) may use all of them.
// The sentences are our own summaries of the assessment named for each species. `sure`: how well its ways are known.
// Pure; unit-tested in tests/ties.test.mts.

export type Tie = "water" | "semi" | "bank" | "coast" | "past";
export const TIES: Record<Tie, { name: string; about: string }> = {
  water: { name: "Lives only in water", about: "It never leaves the water, and lives in rivers, lakes and flooded forest." },
  semi: { name: "Semi-aquatic specialist", about: "It feeds or shelters in fresh water and is built for it, but rests or breeds on land." },
  bank: { name: "Banks and wetlands", about: "It lives beside water and uses it, and much of its time is spent on land." },
  coast: { name: "Also brackish or sea water", about: "Some live in river mouths, lagoons or along the coast. A record there is not one of fresh water." },
  past: { name: "Only in the past", about: "No living animal has been confirmed for many years." },
};

/** How it gets about: "river" cannot leave the water, "banks" keeps to it and crosses land now and then, "land" walks from one river to another. */
export type Moves = "river" | "banks" | "land";

export interface Facts { ties: Tie[]; moves: Moves; sure: "well known" | "partly known" | "little known"; say: string; source: string; url: string; more?: [string, string, string][] } // more: a fact, its source, its address

const iucn = (year: number, doi: string) => ({ source: `IUCN Red List assessment ${year}`, url: `https://doi.org/10.2305/IUCN.UK.${doi}.en` });

const FACTS: Record<string, Facts> = {
  "Inia geoffrensis": { ties: ["water"], moves: "river", sure: "well known", say: "A dolphin of the Amazon and Orinoco. It swims into the flooded forest when the water is high.", ...iucn(2018, "2018-2.RLTS.T10831A50358152") },
  "Platanista gangetica": { ties: ["water"], moves: "river", sure: "well known", say: "A nearly blind dolphin of the Ganges, Brahmaputra and Karnaphuli, mostly in deep pools. Barrages have cut its range into pieces.", ...iucn(2022, "2022-1.RLTS.T41756A50383346") },
  "Platanista minor": { ties: ["water"], moves: "river", sure: "well known", say: "A dolphin of the Indus. Barrages have cut its range into pieces, and it is gone from most of them.", ...iucn(2022, "2022-1.RLTS.T41757A243168232") },
  "Sotalia fluviatilis": { ties: ["water"], moves: "river", sure: "well known", say: "A small dolphin of the Amazon and its large tributaries. The look-alike of the coast and the lower Orinoco, the Guiana dolphin, is another species and not on this map.", ...iucn(2020, "2020-3.RLTS.T190871A50386457") },
  "Lipotes vexillifer": { ties: ["water", "past"], moves: "river", sure: "well known", say: "A dolphin of the middle and lower Yangtze. A survey of its whole range in 2006 found none. The Red List calls it Critically Endangered (Possibly Extinct), not Extinct.", ...iucn(2017, "2017-3.RLTS.T12119A50362206"),
    more: [["Six weeks on the river in late 2006, along its whole known range, without one sighting.", "Turvey and others 2007", "https://doi.org/10.1098/rsbl.2007.0292"],
      ["The specimen it was described from was taken at Dongting Lake on February 18, 1916, by its label, and is in the Smithsonian.", "U.S. National Museum 218293", "https://www.gbif.org/occurrence/1317771993"],
      ["It has no dots here: none of its ten GBIF records with coordinates is a checked record of a living animal. Among them are fossils and traces of DNA in water from Europe, and one sighting that nobody could confirm.", "GBIF", "https://www.gbif.org/species/6QJQR"]] },
  "Trichechus inunguis": { ties: ["water"], moves: "river", sure: "well known", say: "The one manatee that lives only in fresh water. It follows the flood into lakes and floating meadows.", ...iucn(2016, "2016-2.RLTS.T22102A43793736") },
  "Trichechus senegalensis": { ties: ["water", "coast"], moves: "river", sure: "partly known", say: "It lives along the coast of West Africa, in lagoons and mouths, and far up rivers such as the Niger and Senegal.", ...iucn(2015, "2015-4.RLTS.T22104A81904980") },
  "Pteronura brasiliensis": { ties: ["semi"], moves: "banks", sure: "well known", say: "It fishes in family groups in slow rivers, creeks and oxbow lakes, and digs its dens in their banks.", ...iucn(2023, "2023-1.RLTS.T18711A244867206") },
  "Lontra canadensis": { ties: ["semi", "coast"], moves: "banks", sure: "well known", say: "It lives on rivers, lakes and marshes, and on sea coasts from Alaska to California and in the east. It travels over land between waters.", ...iucn(2021, "2021-3.RLTS.T12302A164577078") },
  "Lontra longicaudis": { ties: ["semi", "coast"], moves: "banks", sure: "well known", say: "It lives on rivers, lakes and wetlands from Mexico to Argentina, and on some coasts. Some authors now count the otters north and west of the Andes as a species of their own, Lontra annectens; they are together here.", ...iucn(2022, "2022-2.RLTS.T12304A219373698") },
  "Lontra provocax": { ties: ["semi", "coast"], moves: "banks", sure: "partly known", say: "The huillín of Patagonia lives on lakes and rivers in the north of its range and along sheltered sea channels in the south.", ...iucn(2021, "2021-3.RLTS.T12305A95970485") },
  "Lutra lutra": { ties: ["semi", "coast"], moves: "banks", sure: "well known", say: "It lives on any water with enough fish, sea coasts among them, as in Scotland and Norway, where it still needs fresh water to wash its fur. It crosses land between rivers.", ...iucn(2022, "2022-2.RLTS.T12419A218069689") },
  "Lutra sumatrana": { ties: ["bank", "coast"], moves: "banks", sure: "little known", say: "An otter of peat swamp forest, flooded forest and mangrove in Southeast Asia.", ...iucn(2021, "2021-3.RLTS.T12421A164579488") },
  "Aonyx capensis": { ties: ["semi", "coast"], moves: "banks", sure: "well known", say: "It feels for crabs in shallow water, on rivers, dams and wetlands, and on sea coasts that have fresh water near.", ...iucn(2021, "2021-3.RLTS.T1793A283511258") },
  "Aonyx congicus": { ties: ["bank"], moves: "banks", sure: "little known", say: "An otter of swamps and streams in the rainforest of the Congo Basin.", ...iucn(2021, "2021-3.RLTS.T1794A164576337") },
  "Aonyx cinereus": { ties: ["bank", "coast"], moves: "banks", sure: "partly known", say: "The smallest otter. It lives on streams, marshes, rice fields and mangroves, and eats mostly crabs.", ...iucn(2021, "2021-3.RLTS.T44166A164580923") },
  "Lutrogale perspicillata": { ties: ["bank", "coast"], moves: "banks", sure: "partly known", say: "An otter of large rivers, lakes, rice fields and mangroves in South and Southeast Asia, with a population apart in the marshes of Iraq.", ...iucn(2021, "2021-3.RLTS.T12427A164579961") },
  "Hydrictis maculicollis": { ties: ["semi"], moves: "banks", sure: "partly known", say: "It hunts small fish by sight, so it needs clear fresh water: lakes such as Victoria and Tanganyika, and rivers.", ...iucn(2021, "2021-3.RLTS.T12420A283512853") },
  "Ornithorhynchus anatinus": { ties: ["semi"], moves: "banks", sure: "well known", say: "It feeds only in fresh water and rests in burrows in the bank. It can walk across land to the next water.", ...iucn(2016, "2016-1.RLTS.T40488A21964009") },
  "Hydromys chrysogaster": { ties: ["semi", "coast"], moves: "banks", sure: "well known", say: "The rakali, a large water rat of rivers, lakes and town ponds, and of some beaches and mangroves, in Australia and New Guinea.", ...iucn(2016, "2016-3.RLTS.T10310A22401780") },
  "Hydrochoerus hydrochaeris": { ties: ["bank"], moves: "land", sure: "well known", say: "The largest rodent grazes on land and flees into water. Any river, lake, swamp or farm pond will do, so its records say more about grassland near water than about a river.", ...iucn(2016, "2016-2.RLTS.T10300A22190005") },
  "Hydrochoerus isthmius": { ties: ["bank"], moves: "land", sure: "little known", say: "A smaller capybara of Panama, northern Colombia and northwestern Venezuela, in wetlands and along rivers. Some authors count it with the common capybara.", ...iucn(2016, "2016-2.RLTS.T136277A22189896") },
  "Myocastor coypus": { ties: ["semi", "bank"], moves: "land", sure: "well known", say: "It eats marsh plants and digs in banks. Fur farms brought it from southern South America to North America, Europe, Asia and Africa. It walks from one water to the next.", source: "IUCN Red List assessment 2016", url: "https://www.iucnredlist.org/species/14085/121734257" },
  "Castor canadensis": { ties: ["semi"], moves: "land", sure: "well known", say: "It dams streams and makes its own ponds. Young ones walk over the divide into the next valley, and in Tierra del Fuego they swam the sea channels.", ...iucn(2016, "2016-3.RLTS.T4003A22187946"),
    more: [["Twenty beavers from Canada were let go on Tierra del Fuego in 1946. They have since reached the mainland.", "Huertas Herrera and others 2020", "https://doi.org/10.1371/journal.pone.0232057"],
      ["Most dots there are dams, not animals: of 33,321 records of a Chilean control project, 31,507 were made from satellite images, nearly all in 2019.", "Dataset on GBIF", "https://doi.org/10.15468/rcr2p6"]] },
  "Castor fiber": { ties: ["semi"], moves: "land", sure: "well known", say: "Hunted down to about 1,200 by 1900, it lives again in most of Europe, in many places because people brought it back to where it was native.", ...iucn(2021, "2021-1.RLTS.T4007A197499749") },
  "Ondatra zibethicus": { ties: ["semi", "bank"], moves: "land", sure: "well known", say: "It lives in marshes, ponds, canals and slow rivers and digs in their banks. Brought from North America to Europe and Asia for its fur, it spread on its own from there.", ...iucn(2016, "2016-3.RLTS.T15324A22344525") },
  "Hippopotamus amphibius": { ties: ["semi", "bank"], moves: "land", sure: "well known", say: "It spends the day in rivers, lakes and pools and walks several kilometers at night to graze.", ...iucn(2017, "2017-2.RLTS.T10103A18567364") },
  "Choeropsis liberiensis": { ties: ["bank"], moves: "land", sure: "little known", say: "It lives alone in the lowland forest of West Africa, never far from a stream or swamp, and feeds on land.", ...iucn(2015, "2015-2.RLTS.T10032A18567171") },
  "Desmana moschata": { ties: ["semi"], moves: "banks", sure: "partly known", say: "A water mole of slow floodplain lakes along the Volga, Don and Ural. It has lost most of its range.", ...iucn(2023, "2023-1.RLTS.T6506A231334630") },
  "Galemys pyrenaicus": { ties: ["semi"], moves: "banks", sure: "partly known", say: "A water mole of cold, fast mountain streams in the Pyrenees and the north and center of Iberia.", ...iucn(2024, "2024-2.RLTS.T8826A227363991") },
  "Potamogale velox": { ties: ["semi"], moves: "banks", sure: "little known", say: "It looks like a small otter and hunts crabs at night in forest streams of Central Africa.", ...iucn(2016, "2016-1.RLTS.T18095A97203526") },
  "Micropotamogale lamottei": { ties: ["semi"], moves: "banks", sure: "little known", say: "A small hunter of forest streams and swamps around Mount Nimba, where Guinea, Liberia and Côte d’Ivoire meet.", ...iucn(2018, "2018-2.RLTS.T13393A111940150") },
  "Micropotamogale ruwenzorii": { ties: ["semi"], moves: "banks", sure: "little known", say: "A small hunter of mountain streams around the Rwenzori and Lake Kivu.", ...iucn(2016, "2016-1.RLTS.T13394A21287768") },
};

const two = (name: unknown): string => String(name ?? "").split(" ").slice(0, 2).join(" ");
export const factsOf = (name: unknown): Facts | null => (Object.hasOwn(FACTS, two(name)) ? FACTS[two(name)] : null);
export const SPECIES_WITH_FACTS = Object.keys(FACTS);

// --- what the tools may say ----------------------------------------------------------------------------------

export type Tool = "basins" | "lakes" | "together" | "gaps" | "ranges" | "environment" | "climate" | "downstream" | "introduced";
export interface Use { use: "yes" | "limits" | "no"; why: string }
const YES: Use = { use: "yes", why: "" };
const WATER_ONLY = (f: Facts) => f.moves === "river";

/** May this tool speak of this species, and with what caution? A fish, or any species without facts here: yes. */
export function toolUse(tool: Tool, name: unknown): Use {
  const f = factsOf(name);
  if (!f) return YES;
  if (tool === "environment") return { use: "limits", why: `These figures describe whole river basins where it has been recorded.${WATER_ONLY(f) ? "" : " It lives on banks, marshes or land as well as in water, so they are no description of its habitat."}` };
  if (tool === "climate") return WATER_ONLY(f) ? { use: "limits", why: "It can only live in large rivers and lakes. A basin with a similar climate may have none that is deep enough, or none it could ever reach." }
    : { use: "no", why: "Not offered for this animal: food, banks, hunting and ice decide where it lives more than rainfall and air temperature, and a map of similar climates would look like a forecast." };
  if (tool === "downstream") return WATER_ONLY(f) ? YES
    : f.moves === "banks" ? { use: "limits", why: "It follows rivers but can also walk over land to the next one, so places off this river are possible too." }
    : { use: "no", why: "Not offered for this animal: it walks from one river to another, so a list of basins downstream would leave out the likeliest places. The map shows basin by basin where it has been recorded." };
  return YES;
}

/** Species that a list of "recorded up- or downstream, not yet here" should leave out: the river does not lead them here. */
export const followsRiver = (name: unknown): boolean => toolUse("downstream", name).use !== "no";

// --- the section on a species page ----------------------------------------------------------------------------

export const TIES_NOTE = "A record shows where the animal, its tracks or a specimen was noted. It can stand in the water, on the bank, in a field or on a road, and the map does not tell them apart.";

export function tiesHtml(name: unknown, esc: (s: any) => string): string {
  const f = factsOf(name);
  if (!f) return "";
  return `<section class="report-section ties" id="sr-ties"><h3>How it is tied to fresh water</h3>
    <ul class="ties-list">${f.ties.map((t) => `<li><strong>${esc(TIES[t].name)}.</strong> ${esc(TIES[t].about)}</li>`).join("")}</ul>
    <p>${esc(f.say)}</p>${f.more ? `
    <ul class="ties-more">${f.more.map(([say, by, url]) => `<li>${esc(say)} <a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(by)}</a></li>`).join("")}</ul>` : ""}
    <p class="muted-note">${esc(TIES_NOTE)} Our summary; its ways are ${esc(f.sure)}. Read more: <a href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">${esc(f.source)}</a>.</p></section>`;
}
