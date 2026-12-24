// What is known of one fish in one river beyond its records: its season, its story, its rules. Shown on the river page
// under the species, and first on the Fishing tab. Every note names its source; add one only with a source you have read.

export interface RiverNote {
  at: string[]; // starts of Pfafstetter codes; "=" for exactly this basin
  name: string; // scientific name, as in the lists
  text: string;
  source: string;
  url: string;
  angler?: string; // for the Fishing tab: the fish is named there first, whatever its number of records
}

const POTOMAC = ["7318"];
export const RIVER_NOTES: RiverNote[] = [
  { at: POTOMAC, name: "Alosa sapidissima",
    text: "The river's spring run. American shad come in from the sea to spawn from about early April to the middle of May. Pollution, overfishing and dams emptied the run, and the whole Potomac was closed to shad harvest in 1982. About 18 million young were stocked from 1995 to 2002, and a fishway at Little Falls opened in January 2000. By 2012 the run was judged sustainable again. Few records here does not mean few fish: most counts of the run are not on GBIF.",
    source: "Interstate Commission on the Potomac River Basin, report 16-5", url: "https://www.potomacriver.org/wp-content/uploads/2016/08/ICP16-5_Cummins.pdf",
    angler: "spring run, about April to mid-May; closed to harvest in 1982, so check the rules now" },
  { at: ["=232", "2326"], name: "Alosa alosa",
    text: "Native here, lost from the river during the last century, and being brought back: young fish have been released since 2008. Recent records are of returning or released fish.",
    source: "IUCN Conservation Translocation Specialist Group", url: "https://www.iucn-ctsg.org/publication/re-introduction-of-allis-shad-to-the-river-rhine-system-net/" },
];

export function riverNote(name: string, pfaf: string): RiverNote | null {
  return RIVER_NOTES.find((n) => n.name === name && n.at.some((a) => (a[0] === "=" ? pfaf === a.slice(1) : Boolean(pfaf) && pfaf.startsWith(a)))) || null;
}
