// 2026-12-22: "Hide livebearers" on the killifish map (owner: guppies, goodeids and four-eyed fishes are not usually
// called killifish). The Catalogue of Life files egg-laying killifishes in the same three families, so whole families
// would hide too much: everything in them is hidden except the egg-laying genera below. Tests: tests/livebearers.test.mts.

export const LIVEBEARER_FAMILIES = ["Poeciliidae", "Goodeidae", "Anablepidae"];

/** Genera of those families that are not livebearers. Tomeurus lays fertilised eggs, but it is a poeciliine and is
 * hidden with its relatives. */
export const EGG_LAYING_GENERA = [
  // African lampeyes, and Fluviphylax of South America (Poeciliidae in the Catalogue of Life)
  "Aapticheilichthys", "Aplocheilichthys", "Congopanchax", "Cynopanchax", "Fluviphylax", "Hylopanchax", "Hypsopanchax", "Laciris",
  "Lacustricola", "Lamprichthys", "Micropanchax", "Pantanodon", "Plataplochilus", "Platypanchax", "Poropanchax", "Procatopus", "Rhexipanchax",
  // springfishes and poolfishes (Goodeidae)
  "Crenichthys", "Empetrichthys",
  // white-eye (Anablepidae)
  "Oxyzygonectes",
];

const FAMILIES = new Set(LIVEBEARER_FAMILIES);
const KEPT = new Set(EGG_LAYING_GENERA);

const firstWord = (name: any): string => String(name || "").trim().split(/\s+/)[0] || "";

export function isLivebearer(row: any): boolean {
  return Boolean(row) && FAMILIES.has(String(row.family || "")) && !KEPT.has(String(row.genus || firstWord(row.name)));
}

export interface Livebearers {
  keys: string[]; // species keys
  names: string[]; // first words of a name without a species key: "Poecilia Bloch & Schneider", "Poeciliidae Bonaparte"
}

export function livebearersOf(rows: any[]): Livebearers {
  const own = (Array.isArray(rows) ? rows : []).filter(isLivebearer);
  return { keys: own.map((r) => String(r.key)), names: [...new Set([...LIVEBEARER_FAMILIES, ...own.map((r) => String(r.genus || firstWord(r.name)))])].filter(Boolean) };
}

/** Overview dots per genus: they carry the family and genus themselves. */
export function keepGroupBins(): any[] {
  return ["any", ["!", ["in", ["get", "family"], ["literal", LIVEBEARER_FAMILIES]]], ["in", ["get", "genus"], ["literal", EGG_LAYING_GENERA]]];
}

function nameKept(names: string[]): any[] {
  const text = ["concat", ["to-string", ["get", "scientificName"]], " "];
  return ["!", ["in", ["slice", text, 0, ["index-of", " ", text]], ["literal", names]]];
}

/** Single records and per-species dots: by species key; a record named to genus or family only goes by that name. */
export function keepRecords(lb: Livebearers): any[] {
  const key = ["to-string", ["get", "speciesKey"]];
  return ["case", ["==", key, ""], nameKept(lb.names), ["!", ["in", key, ["literal", lb.keys]]]];
}

/** Approved observations carry a name only. */
export function keepNames(lb: Livebearers): any[] {
  return nameKept(lb.names);
}

/** What is left of a family in the dots key while livebearers are hidden. */
export function keptRelatives(family: string): string | undefined {
  return ({ Poeciliidae: "lampeyes", Goodeidae: "springfishes, poolfishes", Anablepidae: "Oxyzygonectes" } as Record<string, string>)[family];
}

/** "Without livebearers: 42 records of 5 species." Only records named to species can be told apart. "" when the basin
 *  has none of them. */
export function withoutLivebearersText(species: any[], gone: Set<string>): string {
  const rows = Array.isArray(species) ? species : [];
  const left = rows.filter((sp) => !gone.has(String(sp.taxonKey)));
  if (left.length === rows.length) return "";
  if (!left.length) return "Without livebearers: no other species recorded.";
  const n = left.reduce((t, sp) => t + (Number(sp.count) || 0), 0);
  return `Without livebearers: ${n.toLocaleString("en-US")} record${n === 1 ? "" : "s"} of ${left.length} species.`;
}
