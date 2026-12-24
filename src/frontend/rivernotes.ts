// What is known of one fish in one river beyond its records: its season, its story, its rules. Shown on the river page
// under the species, and first on the Fishing tab. Every note names its source; add one only with a source you have read.

export interface RiverNote {
  at: string[]; // starts of Pfafstetter codes; "=" for exactly this basin
  name: string; // scientific name, as in the lists
  head: string; // the story's title, on the card at the top of the page
  text: string;
  source: string;
  url: string;
  more?: [string, string]; // a second source: its name and address
  lost?: string; // the river's name: told all along that river, also where the fish has no record, because it is gone
  angler?: string; // for the Fishing tab: the fish is named there first, whatever its number of records
}

const POTOMAC = ["7318"];
export const RIVER_NOTES: RiverNote[] = [
  { at: POTOMAC, name: "Alosa sapidissima", head: "The spring run of the shad",
    text: "The river's spring run. American shad come in from the sea to spawn from about early April to the middle of May. Pollution, overfishing and dams emptied the run, and the whole Potomac was closed to shad harvest in 1982. About 18 million young were stocked from 1995 to 2002, and a fishway at Little Falls opened in January 2000. By 2012 the run was judged sustainable again. Few records here does not mean few fish: most counts of the run are not on GBIF.",
    source: "Interstate Commission on the Potomac River Basin, report 16-5", url: "https://www.potomacriver.org/wp-content/uploads/2016/08/ICP16-5_Cummins.pdf",
    angler: "spring run, about April to mid-May; closed to harvest in 1982, so check the rules now" },
  { at: ["=232", "2326"], name: "Alosa alosa", head: "A fish brought back",
    text: "Native here, lost from the river during the last century, and being brought back: young fish have been released since 2008. Recent records are of returning or released fish.",
    source: "IUCN Conservation Translocation Specialist Group", url: "https://www.iucn-ctsg.org/publication/re-introduction-of-allis-shad-to-the-river-rhine-system-net/" },
  { at: ["232"], name: "Coregonus oxyrinchus", head: "The fish that was declared extinct",
    text: "The houting of the North Sea's estuaries was declared extinct in 2008, and the Red List still says so. In 2023 researchers compared the DNA of old museum fish with that of living ones and found hardly any difference from the European whitefish. They argue that the houting should not be called extinct. In the Rhine it had been gone since the 1940s. Young fish from a Danish river were released from 1996, and houting now breed here again, so an “extinct” fish has recent records.",
    source: "University of Amsterdam, 2023", url: "https://www.uva.nl/en/news/2023/extinct-fish-is-alive-and-well",
    more: ["IUCN Conservation Translocation Specialist Group", "https://www.iucn-ctsg.org/publication/the-successful-re-introduction-of-north-sea-houting-to-the-r/"] },
  { at: ["782"], name: "Oncorhynchus tshawytscha", head: "One of the world's great salmon rivers",
    text: "Salmon and steelhead once came back to the Columbia and its branches in some of the largest runs in the world: an estimated 10 to 16 million fish a year. Dams on the Columbia and the Snake, and the use of land and water over 150 years, cut the runs down. More adults have passed Bonneville Dam in some recent years, but many of them were raised in hatcheries.",
    source: "Northwest Power and Conservation Council", url: "https://www.nwcouncil.org/reports/2014-columbia-river-basin-fish-and-wildlife-program/part-one-overview" },
  { at: ["772"], name: "Ptychocheilus lucius", head: "A giant minnow cut off by dams",
    text: "The Colorado pikeminnow once lived in the warm reaches of the whole Colorado basin, in seven states. Today it is found only in Colorado, New Mexico and Utah. Dams and diversions block its way and change the river, and predatory fish brought in from elsewhere add to the losses. It has been on the list of endangered species since the first one, in 1967.",
    source: "US Fish and Wildlife Service, recovery plan of 2023", url: "https://www.fws.gov/press-release/2023-09/fish-and-wildlife-service-publishes-final-recovery-plan-colorado-pikeminnow" },
  { at: ["7426"], name: "Percina tanasi", head: "The little fish that held up a dam",
    text: "In 1975 the snail darter was known from one place, where the Tellico Dam was to be built, and was listed as endangered. Congress let the dam be finished all the same. Darters were moved to the Hiwassee and Holston rivers, and more were later found living in other streams. In 2022 the fish was taken off the list as recovered.",
    source: "US Fish and Wildlife Service", url: "https://www.fws.gov/story/2022-10/frequently-asked-questions" },
  { at: ["742"], name: "Hypophthalmichthys molitrix", head: "The carp that jump",
    text: "Silver carp were brought to the United States in the 1970s and 1980s to keep algae down in fish farms and sewage ponds. By the 1990s floods had let them into the Mississippi, and they spread fast through its rivers. The sound of a boat's motor can make them leap up to 3 metres out of the water.",
    source: "US Fish and Wildlife Service", url: "https://fws.gov/species/silver-carp-hypophthalmichthys-molitrix" },
  { at: ["6228"], name: "Paracheirodon axelrodi", head: "The aquarium fish that helps to keep a forest",
    text: "People of the Rio Negro catch wild cardinal tetras for aquariums around the world, a living that gives them a reason to keep the forest standing. Long droughts, and tetras bred on farms in Southeast Asia, now threaten that trade.",
    source: "Georgia Aquarium", url: "https://www.georgiaaquarium.org/resource-center/stories/buy-a-fish-save-a-tree-georgia-aquarium-explores-the-amazon-basin-in-support-of-sustainable-tetra-fisheries/" },
  { at: ["622"], name: "Brachyplatystoma rousseauxii", head: "The longest journey in fresh water",
    text: "The dorado, a giant catfish, hatches in or near the Andes, drifts down the Amazon while very young, grows up in the river's mouth and swims back up to spawn: up to about 11,600 km in one life, the longest known migration of any fish that stays in rivers. Dams planned in the Andes could cut the way to where it spawns.",
    source: "Barthem and others 2017, Scientific Reports", url: "https://link.springer.com/10.1038/srep41784" },
  { at: ["442"], name: "Pangasianodon gigas", head: "A giant with few left",
    text: "The Mekong giant catfish is critically endangered: its numbers have fallen by about 80% since the 1980s. Overfishing is one cause. Large dams are another, because they stop big catfishes on the way to where they breed.",
    source: "Natural History Museum, London, 2024", url: "https://www.nhm.ac.uk/discover/news/2024/march/giant-fishes-mekong-river-risk-extinction.html" },
  { at: ["434"], name: "Psephurus gladius", head: "Gone in our own time",
    text: "The Chinese paddlefish grew to as much as 7 metres. The Gezhouba Dam split its population in two, and overfishing did the rest. The last living one was seen in 2003. Surveys of the whole Yangtze basin in 2017 and 2018 found 332 kinds of fish, but no paddlefish.",
    source: "Mongabay, on Zhang and others 2020", url: "https://news.mongabay.com/2020/01/chinese-paddlefish-extinct-largest-freshwater-fish-species/", lost: "Yangtze" },
  { at: ["227"], name: "Acipenser huso", head: "Sturgeons stopped at the Iron Gates",
    text: "Sturgeons once swam from the Black Sea up the Danube as far as Germany. The two Iron Gates dams, built in the 1970s and 1980s, leave them the lowest 863 km. Young beluga, the largest of them, are still tagged there by scientists of the Danube delta. Fish passes at the dams could open another 800 km, but at a wall of water 35 metres high they are hard to build, and whether it can be done still has to be studied.",
    source: "International Commission for the Protection of the Danube River", url: "https://icpdr.org/publications/cut-river-reconnecting-sturgeon-migration-routes", lost: "Danube" },
  { at: ["17297", "17298", "17299"], name: "Lates niloticus", head: "The perch that changed a lake",
    text: "Nile perch were put into Lake Victoria in the 1950s. In the 1980s their numbers shot up, and the lake's own small cichlids, more than 500 kinds found nowhere else, vanished from large parts of it. Some 200 of them may be extinct. Some of the others have come back since.",
    source: "Witte and others 2013", url: "https://www.eawag.ch/fileadmin/user_upload/tx_userprofiles/upload/vanrijss/Witte_et_al._2013.pdf" },
  { at: ["233038"], name: "Anguilla anguilla", head: "Eels against the current",
    text: "Young eels come in from the sea and swim up the Thames and its side streams, where more than 2,000 barriers stand in their way. Since the 1980s the number of young eels reaching Europe has fallen by 90 to 95%, and the eel is critically endangered.",
    source: "Zoological Society of London", url: "https://www.zsl.org/eels" },
  { at: ["564"], name: "Maccullochella peelii", head: "Australia's great river fish",
    text: "The Murray cod is listed as vulnerable under Australian law. In New South Wales it may not be taken from 1 September to 30 November, while it breeds, except in Copeton and Blowering dams. In South Australia none may be taken from the Murray at any time, and from 1 August to 31 December nobody may even fish for it there. Rules change: check them before you go.",
    source: "New South Wales DPI", url: "https://www.dpi.nsw.gov.au/about-us/media-centre/releases/2024/general/murray-cod-and-murray-crayfish-season-closes-1-september",
    more: ["South Australia, PIRSA", "https://pir.sa.gov.au/murray-cod"],
    angler: "New South Wales: closed 1 September to 30 November, except Copeton and Blowering dams; South Australia: none may be taken from the Murray, and no fishing for it 1 August to 31 December; check the rules now" },
];

const holds = (n: RiverNote, pfaf: string) => n.at.some((a) => (a[0] === "=" ? pfaf === a.slice(1) : Boolean(pfaf) && pfaf.startsWith(a)));

/** The stories of the river with this code, those told of the smallest area first. */
export function storiesHere(pfaf: string): RiverNote[] {
  const size = (n: RiverNote) => Math.max(...n.at.map((a) => a.replace("=", "").length));
  return RIVER_NOTES.filter((n) => holds(n, pfaf)).sort((a, b) => size(b) - size(a));
}

export function riverNote(name: string, pfaf: string): RiverNote | null {
  return RIVER_NOTES.find((n) => n.name === name && holds(n, pfaf)) || null;
}
