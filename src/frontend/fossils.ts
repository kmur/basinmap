// 2027-01-02: animals that died out long before people, which GBIF holds as records beside the living ones. Records marked as
// fossils, and those of paleontology datasets, never got onto the maps; these came as plain specimens without a word about
// age. New builds leave them out (data-pipeline/exclusions.py has the same two lists); the releases made before are cleared
// here: no dot, no basin, no number, and the species' own report says why. A species that died out in our time (the baiji,
// Skiffia, Coregonus) is no fossil and keeps its records. Tested in tests/fossils.test.mts.

export const FOSSIL_GENERA: ReadonlySet<string> = new Set(["Amiopsis", "Solnhofenamia", "Caturus", "Lepidotes", "Vorhisia", "Dastilbe", "Notogoneus", "Erismatopterus", "Percopsiformorum", "Tarsichthys", "Taubateia", "Propotomida"]);
/** Of genera that still live. */
export const FOSSIL_SPECIES: ReadonlySet<string> = new Set(["Acipenser albertensis", "Alligator hailensis", "Melanosuchus latrubessei", "Crocodylus anthropophagus", "Crocodylus falconensis", "Crocodylus selaslophensis", "Crocodylus solaris", "Crocodilus humilis", "Brachyplatystoma promagdalena"]);
export const isFossil = (name: unknown): boolean => FOSSIL_GENERA.has(String(name).split(" ")[0]) || FOSSIL_SPECIES.has(String(name).split(" ").slice(0, 2).join(" "));
export const FOSSIL_WHY = "A fossil: this animal died out millions of years ago.";

/** Those with records in the releases made before, by Catalogue of Life key: the dots carry the key, not the age. */
export const FOSSIL_KEYS: Readonly<Record<string, string>> = {
  "3SB": "Percopsiformorum enigmaticus", "8HB7S": "Propotomida michaudi", KTXN8: "Erismatopterus levatus", L9DH2: "Amiopsis lepidota", LZQHS: "Brachyplatystoma promagdalena",
  M4PWJ: "Acipenser albertensis", M9RG4: "Caturus furcatus", Q7DXV: "Lepidotes gigas", QX67P: "Melanosuchus latrubessei", RB6CP: "Notogoneus osculus", SSDVR: "Solnhofenamia elongata",
  TCDTW: "Tarsichthys macrurus", TCVQH: "Taubateia paraiba", TWB7F: "Vorhisia vulpes", VPMGB: "Dastilbe moraesi",
};

/** A map filter that leaves their dots out. */
export const fossilClause = (): any => ["match", ["to-string", ["get", "speciesKey"]], Object.keys(FOSSIL_KEYS), false, true];

/** A species index without their records: the row stays, as that of a species without one. */
export const withoutFossilRecords = (rows: any[]): any[] => rows.map((r) => (isFossil(r?.name) && Number(r.occurrence_count) > 0
  ? { ...r, occurrence_count: 0, basin_count: 0, first_year: 0, last_year: 0, bbox: null, fossil_records: Number(r.occurrence_count) } : r));

export const fossilReport = (records: number): string => `${FOSSIL_WHY} GBIF has ${records === 1 ? "one record" : records > 1 ? `${records.toLocaleString("en-US")} records` : "records"} of it, from the rocks it was dug out of. The maps show animals of our time, so it has no dot, no river basin and no climate here.`;
