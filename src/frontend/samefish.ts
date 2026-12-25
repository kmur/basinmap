// 2026-12-25: one fish listed twice. The Catalogue of Life holds each of these species under two genera, from two of its
// source lists, and GBIF's records are split between them. Each pair has the same second name, author and year, and was
// looked up: FishBase gives one as a synonym of the other, or does not know the genus of the first; the ashy darters and
// the Etowah darter (Allohistium, Nothonotus) are genera some authors split from Etheostoma. A shared second name alone
// is no proof: Metynnis maculatus and Serrasalmus maculatus, both named by Kner in 1858, are two fishes.
// Key of the name folded away: [that name, key of the name kept, the name kept]. Kept is the name the Red List uses, or
// else the one with more records. Counted once in reports, on river pages and in basin_richness.py, which reads this file.
export const SAME_FISH: Record<string, [string, string, string]> = {
  "KVLKZ": ["Mollienesia sphenops", "4KSFJ", "Poecilia sphenops"],
  "D5DZN": ["Paracapoeta trutta", "QRG2", "Capoeta trutta"],
  "KVFQ5": ["Hypsilepis cornutus", "3WH79", "Luxilus cornutus"],
  "D5DH5": ["Paranotropis volucellus", "47ZL2", "Notropis volucellus"],
  "6LNQ5": ["Hemiancistrus maracaiboensis", "PNMTP", "Hypostomus maracaiboensis"],
  "D5GBW": ["Peckoltichthys bachi", "75VVJ", "Peckoltia bachi"],
  "58FGL": ["Trichomycterus davisi", "D5G39", "Cambeva davisi"],
  "VS4XZ": ["Mauri rivulatus", "58FLK", "Trichomycterus rivulatus"],
  "4D48X": ["Paramyloplus ternetzi", "4547T", "Myloplus ternetzi"],
  "68T3F": ["Bryconamericus alpha", "D5D4F", "Knodus alpha"],
  "KV4N6": ["Chalcinus angulatus", "58Z44", "Triportheus angulatus"],
  "KVBWS": ["Heterogramma taeniatum", "FNCS", "Apistogramma taeniata"],
  "35XDD": ["Didogobius splechtnai", "D58FR", "Marcelogobius splechtnai"],
  "VR4C7": ["Pararcholaemus guchereauae", "36Y2L", "Distocyclus guchereauae"],
  "LDP7B": ["Allohistium cinereum", "3BL2Z", "Etheostoma cinereum"],
  "LDP7F": ["Allohistium maydeni", "3BL4Y", "Etheostoma maydeni"],
  "R8NG9": ["Nothonotus etowahae", "3BL3P", "Etheostoma etowahae"],
  "D5FMT": ["Orthrias angorae", "4BG7L", "Oxynoemacheilus angorae"],
  "V967P": ["Rakthamichthys roseni", "44962", "Monopterus roseni"],
};
