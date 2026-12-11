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
  metric?: string;
  hide?: string[]; // layers turned off: "records" lets a choropleth show through
  camera: [number, number, number]; // lng, lat, zoom
}

export const FEATURED: FeaturedView[] = [
  { id: "snakehead-us", title: "Northern snakehead in the eastern US", dataset: "invasive-watch",
    taxon: { kind: "species", label: "Channa argus" }, camera: [-77.2, 38.9, 6.2],
    caption: "An Asian predator first found in a Maryland pond in 2002, now in the Potomac and beyond." },
  { id: "tilapia-hawaii", title: "Tilapias in Hawaiʻi", dataset: "invasive-watch",
    taxon: { kind: "genus", label: "Oreochromis" }, camera: [-157.4, 20.6, 6.6],
    caption: "Introduced tilapias on islands that HydroBASINS does not cover: the records show as points outside basins." },
  { id: "carp-introduced", title: "Common carp around the world", dataset: "invasive-watch",
    taxon: { kind: "species", label: "Cyprinus carpio" }, metric: "introduced_count", camera: [20, 22, 1.4],
    caption: "Basins coloured by the carp records their publishers state as introduced." },
  { id: "malawi-mbuna", title: "Mbuna of Lake Malawi", dataset: "cichlidae",
    taxon: { kind: "genus", label: "Maylandia" }, camera: [34.6, -12.2, 6.8],
    caption: "Rock-dwelling cichlids from one of the largest species radiations of any vertebrate group." },
  { id: "tanganyika-tropheus", title: "Tropheus of Lake Tanganyika", dataset: "cichlidae",
    taxon: { kind: "genus", label: "Tropheus" }, camera: [29.8, -6.4, 6.3],
    caption: "Cichlids whose colour forms differ from one stretch of rocky shore to the next." },
  { id: "strawberry-frog", title: "Strawberry poison frog", dataset: "dendrobatidae",
    taxon: { kind: "species", label: "Oophaga pumilio" }, camera: [-82.2, 9.5, 7],
    caption: "Listed on CITES Appendix II: contributed records of this species are shown generalised to about 11 km." },
  { id: "nothobranchius", title: "Annual killifishes of East Africa", dataset: "default",
    taxon: { kind: "genus", label: "Nothobranchius" }, camera: [36, -6, 4.6],
    caption: "Fish of seasonal pools that survive the dry season as eggs buried in the mud." },
  { id: "desert-pupfish", title: "Desert pupfishes", dataset: "default",
    taxon: { kind: "genus", label: "Cyprinodon" }, camera: [-111.5, 31, 4.8],
    caption: "Pupfishes of springs and desert rivers in the US and Mexico, several of them critically endangered." },
  { id: "rainbowfish-richness", title: "Rainbowfishes of New Guinea and Australia", dataset: "melanotaeniidae",
    metric: "species_count", hide: ["records"], camera: [140, -6, 4.4],
    caption: "Basins coloured by the number of rainbowfish species recorded in each." },
];

/** The query string (without "?") that opens a featured view. */
export function featuredQuery(f: FeaturedView): string {
  return encodeView({
    dataset: f.dataset,
    taxon: f.taxon,
    metric: f.metric,
    hide: f.hide,
    camera: { lng: f.camera[0], lat: f.camera[1], zoom: f.camera[2], bearing: 0, pitch: 0 },
  });
}

/** The featured views whose dataset is offered here (all when the catalog is unknown). */
export function availableFeatured(datasetIds: string[]): FeaturedView[] {
  if (!datasetIds || !datasetIds.length) return FEATURED.filter((f) => f.dataset === "default");
  return FEATURED.filter((f) => datasetIds.includes(f.dataset));
}

/** Which featured view, if any, the current address opens (same dataset, taxon and metric). */
export function currentFeatured(search: string, list: FeaturedView[]): string {
  const p = new URLSearchParams(search);
  const ds = p.get("dataset") || "default";
  const taxon = p.get("taxon") || "";
  const metric = p.get("m") || "";
  const hit = list.find((f) => f.dataset === ds && (f.taxon ? `${f.taxon.kind}:${f.taxon.label}` : "") === taxon && (f.metric || "") === metric);
  return hit ? hit.id : "";
}
