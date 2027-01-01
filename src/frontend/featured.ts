// Stage 19 part 2: featured views. One-click views that show what the site can do, for partners and visitors.
// Each is a saved view (viewstate.ts) with a one-line caption; links whose dataset is not in the catalog are
// left out. Taxon labels are the maps' own labels (checked on staging, 2026-12-11). Pure (tests/featured.test.mts).

import { encodeView } from "./viewstate.ts";

export interface FeaturedView {
  id: string;
  title: string;
  caption: string;
  dataset: string; // dataset id ("default" = the killifish map)
  taxon?: { kind: string; label: string };
  moreTaxa?: { kind: string; label: string }[]; // shown together with taxon
  metric?: string;
  month?: number; // 0 to 11, for a monthly colouring
  springs?: boolean; // springs by water temperature
  hide?: string[]; // layers turned off: "records" lets a choropleth show through
  place?: string[]; // 2026-12-12: show only these countries or states (pl=)
  placeMode?: string; // "fade": other places' records faded instead of hidden
  overlays?: string[]; // 2026-12-12: other maps' records as rings (ov=); the view needs those maps too
  camera: [number, number, number]; // lng, lat, zoom
}

export const FEATURED: FeaturedView[] = [
  // 2026-12-24: four for aquarists, each a whole community or the season or slope it lives by
  { id: "rio-negro-community", title: "Blackwater community of the Rio Negro", dataset: "characiformes", overlays: ["cichlidae", "siluriformes"],
    camera: [-62.9, -0.9, 7], caption: "Tetras and their relatives (dots) with cichlids and catfishes (rings) around Barcelos. Click a basin for its whole community." },
  { id: "west-african-annuals", title: "Killifishes and rains of West Africa", dataset: "default", taxon: { kind: "genus", label: "Callopanchax" },
    moreTaxa: [{ kind: "genus", label: "Fundulopanchax" }, { kind: "genus", label: "Pronothobranchius" }], metric: "month_precip", month: 7, camera: [-3.2, 8.4, 4.3],
    caption: "August: heavy rain in Guinea, a dry spell on Ghana's coast. Where pools dry out, the eggs of some of these fishes wait in the mud." },
  { id: "hillstream-slopes", title: "Hillstream loaches on steep land", dataset: "hillstream-loaches", taxon: { kind: "family", label: "Balitoridae" },
    moreTaxa: [{ kind: "family", label: "Gastromyzontidae" }], metric: "env_slope_deg", camera: [106, 17, 4.6],
    caption: "Basins of Southeast Asia colored by the average slope of the land. These loaches cling to rocks in fast mountain streams." },
  { id: "florida-springs", title: "Florida's springs and tropical fishes gone wild", dataset: "siluriformes", taxon: { kind: "family", label: "Loricariidae" }, overlays: ["cichlidae"],
    springs: true, camera: [-81.7, 28.6, 7.2], caption: "Diamonds: springs, by water temperature. Dots: plecos, rings: cichlids, all introduced. Warm springs help some last the winter." },
  // 2027-01-01: four places of the freshwater mammals (the baiji has no dots: its species page; the African Great Lakes: their lake pages)
  { id: "amazon-mammals", title: "River mammals of the Amazon and Rio Negro", dataset: "freshwater-mammals", taxon: { kind: "species", label: "Inia geoffrensis" },
    moreTaxa: [{ kind: "species", label: "Sotalia fluviatilis" }, { kind: "species", label: "Pteronura brasiliensis" }, { kind: "species", label: "Hydrochoerus hydrochaeris" }, { kind: "species", label: "Trichechus inunguis" }], camera: [-62.5, -3.4, 5.4],
    caption: "Two river dolphins, giant otter, capybara and the Amazonian manatee, whose dots are kept vague on purpose." },
  { id: "murray-darling-mammals", title: "Platypus and rakali in the Murray–Darling", dataset: "freshwater-mammals", taxon: { kind: "species", label: "Ornithorhynchus anatinus" },
    moreTaxa: [{ kind: "species", label: "Hydromys chrysogaster" }], camera: [146.2, -34.6, 5.6],
    caption: "An egg-laying mammal and a water rat of the same rivers. Both are natives, and both dig burrows in the banks." },
  { id: "tierra-del-fuego-beavers", title: "Beavers of Tierra del Fuego", dataset: "freshwater-mammals", taxon: { kind: "species", label: "Castor canadensis" },
    camera: [-69, -54.3, 6.6], caption: "North American beavers were released here in 1946. Most dots are dams that a Chilean project found on satellite images." },
  { id: "potomac-mammals", title: "Water mammals of the Potomac", dataset: "freshwater-mammals", taxon: { kind: "species", label: "Castor canadensis" },
    moreTaxa: [{ kind: "species", label: "Ondatra zibethicus" }, { kind: "species", label: "Lontra canadensis" }, { kind: "species", label: "Myocastor coypus" }], camera: [-77.6, 39.1, 7.2],
    caption: "Beaver, muskrat and river otter are at home here; the nutria comes from South America." },
  // 2026-12-12: places alone and maps together (codes checked against Natural Earth admin-1 v5.1.2)
  { id: "texas-killifish", title: "Killifishes of Texas", dataset: "default", place: ["US-TX"], camera: [-99.4, 31.2, 5.4],
    caption: "Every killifish record made in Texas, alone: desert pupfishes, Gambusia, topminnows. Choose “Others faded” to see the neighbors." },
  { id: "florida-cichlids", title: "Florida: killifishes and cichlids", dataset: "default", place: ["US-FL"], overlays: ["cichlidae"],
    camera: [-81.6, 27.6, 6.2],
    caption: "Florida's killifishes (dots) with its cichlids (rings), most of them introduced from Africa and the Americas." },
  { id: "queensland-invaders", title: "Queensland: rainbowfishes and invaders", dataset: "melanotaeniidae", place: ["AU-QLD"],
    overlays: ["invasive-watch"], camera: [145.5, -20.5, 5],
    caption: "Native rainbowfishes of Queensland (dots) with invasive fishes such as tilapia, carp and mosquitofish (rings)." },
  { id: "choco-frogs", title: "Poison dart frogs of Chocó, Colombia", dataset: "dendrobatidae", place: ["CO-CHO"], camera: [-76.9, 5.6, 6.6],
    caption: "The frogs of one of the wettest places on Earth, home of the golden poison frog, shown on their own." },
  { id: "snakehead-us", title: "Northern snakehead in the eastern US", dataset: "invasive-watch",
    taxon: { kind: "species", label: "Channa argus" }, camera: [-77.2, 38.9, 6.2],
    caption: "An Asian predator first found in a Maryland pond in 2002, now in the Potomac and beyond." },
  { id: "tilapia-hawaii", title: "Tilapias in Hawaiʻi", dataset: "invasive-watch",
    taxon: { kind: "genus", label: "Oreochromis" }, camera: [-157.4, 20.6, 6.6],
    caption: "Introduced tilapias on islands that HydroBASINS does not cover: the records show as points outside basins." },
  { id: "carp-introduced", title: "Common carp around the world", dataset: "invasive-watch",
    taxon: { kind: "species", label: "Cyprinus carpio" }, metric: "introduced_count", camera: [20, 22, 1.4],
    caption: "Basins colored by the carp records their publishers state as introduced." },
  { id: "malawi-mbuna", title: "Mbuna of Lake Malawi", dataset: "cichlidae",
    taxon: { kind: "genus", label: "Maylandia" }, camera: [34.6, -12.2, 6.8],
    caption: "Rock-dwelling cichlids from one of the largest species radiations of any vertebrate group." },
  { id: "tanganyika-tropheus", title: "Tropheus of Lake Tanganyika", dataset: "cichlidae",
    taxon: { kind: "genus", label: "Tropheus" }, camera: [29.8, -6.4, 6.3],
    caption: "Cichlids whose color forms differ from one stretch of rocky shore to the next." },
  { id: "strawberry-frog", title: "Strawberry poison frog", dataset: "dendrobatidae",
    taxon: { kind: "species", label: "Oophaga pumilio" }, camera: [-82.2, 9.5, 7],
    caption: "Listed on CITES Appendix II: contributed records of this species are shown generalized to about 11 km." },
  { id: "nothobranchius", title: "Annual killifishes of East Africa", dataset: "default",
    taxon: { kind: "genus", label: "Nothobranchius" }, camera: [36, -6, 4.6],
    caption: "Fish of seasonal pools that survive the dry season as eggs buried in the mud." },
  { id: "desert-pupfish", title: "Desert pupfishes", dataset: "default",
    taxon: { kind: "genus", label: "Cyprinodon" }, camera: [-111.5, 31, 4.8],
    caption: "Pupfishes of springs and desert rivers in the US and Mexico, several of them critically endangered." },
  { id: "rainbowfish-richness", title: "Rainbowfishes of New Guinea and Australia", dataset: "melanotaeniidae",
    metric: "species_count", hide: ["records"], camera: [140, -6, 4.4],
    caption: "Basins colored by the number of rainbowfish species recorded in each." },
];

/** The query string (without "?") that opens a featured view. */
export function featuredQuery(f: FeaturedView): string {
  return encodeView({
    dataset: f.dataset,
    taxon: f.taxon,
    moreTaxa: f.moreTaxa,
    metric: f.metric,
    month: f.month,
    springs: f.springs,
    hide: f.hide,
    place: f.place,
    placeMode: f.placeMode,
    overlays: f.overlays,
    camera: { lng: f.camera[0], lat: f.camera[1], zoom: f.camera[2], bearing: 0, pitch: 0 },
  });
}

/** The featured views whose dataset is offered here (all when the catalog is unknown). */
export function availableFeatured(datasetIds: string[]): FeaturedView[] {
  if (!datasetIds || !datasetIds.length) return FEATURED.filter((f) => f.dataset === "default");
  return FEATURED.filter((f) => datasetIds.includes(f.dataset) && (f.overlays || []).every((o) => datasetIds.includes(o)));
}

/** Which featured view, if any, the current address opens (same dataset, taxa, metric, places and maps on top). */
export function currentFeatured(search: string, list: FeaturedView[]): string {
  const p = new URLSearchParams(search);
  const ds = p.get("dataset") || "default";
  const taxon = p.get("taxon") || "";
  const metric = p.get("m") || "";
  const place = p.get("pl") || "";
  const hit = list.find((f) => f.dataset === ds && [...(f.taxon ? [f.taxon] : []), ...(f.moreTaxa || [])].map((t) => `${t.kind}:${t.label}`).join(",") === taxon && (f.metric || "") === metric
    && (f.place || []).join(",") === place && (f.overlays || []).join(",") === (p.get("ov") || ""));
  return hit ? hit.id : "";
}
