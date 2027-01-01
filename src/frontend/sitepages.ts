// 2026-12-25: the site's own pages in its search boxes: the collectors, each by name, and the pages that are not
// maps or stories. The names are those of data/collectors.json (tests/sitepages.test.mts holds the two together).
import { lakePageHits } from "./lakenames.ts";
import { fold, matchLevel } from "./globalsearch.ts";
import type { GsItem } from "./globalsearch.ts";

/** id, name, and other ways to type it; behind a "|" what the person is also looked for by: a place, a fish, a museum. Those
 *  words find them, but only a name puts them above the fishes ("Tennessee" led to John Latendresse first, "betta" to Mulyadi). */
export const COLLECTORS: [string, string, string?][] = [
  ["roloff", "Erhard Roloff"],
  ["clausen", "Herluf Stenholt Clausen"],
  ["scheel", "Jørgen J. Scheel", "Jorgen Scheel"],
  ["huber", "Jean H. Huber"],
  ["amiet", "Jean-Louis Amiet"],
  ["gery", "Jacques Géry", "Gery"],
  ["radda", "Alfred C. Radda"],
  ["puerzl", "Eduard Pürzl", "Puerzl"],
  ["lambert", "Jacques G. Lambert"],
  ["thys", "Dirk Thys van den Audenaerde", "Audenaerde"],
  ["etzel", "Vollrad Etzel"],
  ["buytaert", "John Buytaert and Walter Wachters"],
  ["wildekamp", "Ruud Wildekamp"],
  ["seegers", "Lothar Seegers"],
  ["watters", "Brian R. Watters"],
  ["derham", "Patrick de Rham"],
  ["thomerson", "Jamie E. Thomerson"],
  ["costa", "Wilson J. E. M. Costa"],
  ["taphorn", "Donald C. Taphorn"],
  ["vermeulen", "Frans B. M. Vermeulen"],
  ["volcan", "Matheus V. Volcan"],
  ["daget", "Jacques Daget"],
  ["loiselle", "Paul V. Loiselle"],
  ["nagy", "Béla Nagy"],
  ["polacik", "Matej Polačik", "Polacik | Nothobranchius furzeri Brno"],
  ["malumbres", "Francisco Malumbres"],
  ["berkenkamp", "Heinz Otto Berkenkamp"],
  ["romand", "Raymond Romand"],
  ["eberl", "Wolfgang Eberl"],
  ["brosset", "André Brosset"],
  ["blair", "David Blair"],
  ["bates", "George Latimer Bates"],
  ["ansorge", "William John Ansorge"],
  ["lacorte", "Rosario LaCorte", "Rosario La Corte"],
  ["lange", "Gary Lange"],
  ["natterer", "Johann Natterer"],
  ["thayer", "Thayer Expedition", "Louis Agassiz William James | Brazil"],
  ["catherwood", "Catherwood Expedition to Peru", "Ruth Patrick | Iquitos Tingo Maria 1955"],
  ["haseman", "Haseman’s Carnegie Museum Expedition", "John D. Haseman | Eigenmann South America Brazil Bolivia Paraguay 1907 1910"],
  ["congo", "American Museum Congo Expedition", "Herbert Lang James Chapin | Stanleyville Avakubi Faradje 1909 1915"],
  ["tanganyika", "Belgian Lake Tanganyika Expedition", "Exploration hydrobiologique du lac Tanganika Max Poll Leloup Capart | Kigoma Albertville 1946 1947"],
  ["calhamazon", "Calhamazon Project", "John Lundberg | Amazon deep channels trawl 1992 1996"],
  ["axelrod", "Herbert R. Axelrod", "Herbert Axelrod | cardinal tetra"],
  ["schwartz", "Adolfo Schwartz"],
  ["figueiredo", "José Lima de Figueiredo", "Jose Lima de Figueiredo"],
  ["linke", "Horst Linke"],
  ["mulyadi", "Mulyadi Tjoa Hong Tjai", "| Betta mulyadii"],
  ["gardner", "R. D. Gardner", "Captain Gardner | gardneri"],
  ["bruce", "Major G. E. Bruce", "George Evans Bruce"],
  ["darwin", "Charles Darwin", "| HMS Beagle"],
  ["anisits", "Juan Daniel Anisits", "Dániel Anisits | bloodfin tetra Paraguay"],
  ["hartt", "Charles Frederick Hartt", "Charles Hartt | Thayer Expedition"],
  ["james", "William James", "| Thayer Expedition Amazon"],
  ["bartlett", "Edward Bartlett", "| Huallaga Peru Sarawak"],
  ["baudon", "Alfred Baudon", "| Bangui"],
  ["christy", "Cuthbert Christy", "Cuthbert Christy | Lake Malawi Nyasa Tanganyika Congo"],
  ["ternetz", "Carl Ternetz", "| black tetra Orinoco Rio Negro"],
];
/** The same for /ichthyologists (data/ichthyologists.json). */
export const ICHTHYOLOGISTS: [string, string, string?, string?][] = [
  ["guenther", "Albert Günther", "Albert Guenther"],
  ["trewavas", "Ethelwynn Trewavas"],
  ["lohberger", "Karl Lohberger"],
  ["deckert", "Kurt Deckert"],
  ["peters", "Wilhelm Peters"],
  ["guichenot", "Alphonse Guichenot"],
  ["gill", "Theodore Gill"],
  ["boulenger", "George Albert Boulenger"],
  ["bleeker", "Pieter Bleeker"],
  ["eigenmann", "Carl H. Eigenmann", "Carl Eigenmann"],
  ["rosa-eigenmann", "Rosa Smith Eigenmann", "Rosa Smith"],
  ["cuvier", "Georges Cuvier"],
  ["valenciennes", "Achille Valenciennes"],
  ["steindachner", "Franz Steindachner"],
  ["ahl", "Ernst Ahl"],
  ["regan", "Charles Tate Regan"],
  ["pellegrin", "Jacques Pellegrin"],
  ["poll", "Max Poll"],
  ["myers", "George S. Myers", "George Sprague Myers"],
  ["hubbs", "Carl L. Hubbs"],
  ["jordan", "David Starr Jordan"],
  ["agassiz", "Louis Agassiz"],
  ["hamilton", "Francis Hamilton", "Francis Buchanan-Hamilton"],
  ["day", "Francis Day"],
  ["cantor", "Theodore Cantor", "Theodor Edward Cantor"],
  ["goode", "George Brown Goode"],
  ["walbaum", "Johann Julius Walbaum"],
  ["cope", "Edward Drinker Cope"],
  ["girard", "Charles Girard"],
  ["bloch", "Marcus Elieser Bloch", "Marcus Eliezer Bloch"],
  ["meek", "Seth Eugene Meek"],
  ["allen", "Gerald R. Allen", "Gerry Allen"],
  ["suttkus", "Royal D. Suttkus"],
  ["berg", "Lev S. Berg", "Leo Berg"],
  ["evermann", "Barton Warren Evermann"],
  ["gilbert", "Charles Henry Gilbert"],
  ["garman", "Samuel Garman", "Samuel Walton Garman"],
  ["nichols", "John Treadwell Nichols"],
  ["kottelat", "Maurice Kottelat"],
  ["smith", "Hugh McCormick Smith", "Hugh M. Smith"],
  ["herre", "Albert W. Herre", "Albert Herre"],
  ["hora", "Sunder Lal Hora", "S. L. Hora"],
  ["pallas", "Peter Simon Pallas"],
  ["fowler", "Henry Weed Fowler"],
  ["ringuelet", "Raúl A. Ringuelet"],
  ["rafinesque", "Constantine Samuel Rafinesque", "| John James Audubon invented fishes"],
  ["linnaeus", "Carl Linnaeus", "Carl von Linné Carolus"],
  ["kullander", "Sven O. Kullander", "Sven Kullander"],
  ["fang", "Fang Fang Kullander", "Fang Fang"],
  ["britz", "Ralf Britz", "Dr Ralf Britz"],
  ["eschmeyer", "William N. Eschmeyer", "Bill Eschmeyer | Catalog of Fishes catalogue"],
  ["scopoli", "Giovanni Antonio Scopoli", "Johann Anton Scopoli"],
  ["gray", "John Edward Gray"],
  ["carlos-berg", "Carlos Berg", "Karl Berg"],
  ["lea", "Isaac Lea", "", "freshwater mussels"],
  ["say", "Thomas Say", "", "freshwater mussels"],
  ["conrad", "Timothy Abbott Conrad", "", "freshwater mussels"],
  ["simpson", "Charles Torrey Simpson", "", "freshwater mussels"],
  ["ortmann", "Arnold E. Ortmann", "Arnold Edward Ortmann", "freshwater mussels and crayfishes"],
  ["haas", "Fritz Haas", "", "freshwater mussels"],
  ["stansbery", "David H. Stansbery", "David Stansbery", "freshwater mussels"],
  ["latendresse", "John Latendresse", "Latendrese | Tennessee pearls", "freshwater mussels"],
  ["hobbs", "Horton H. Hobbs Jr.", "Horton Hobbs", "crayfishes"],
  ["faxon", "Walter Faxon", "", "crayfishes"],
  ["hagen", "Hermann August Hagen", "Hermann Hagen", "crayfishes"],
  ["riek", "Edgar F. Riek", "Edgar Riek", "crayfishes"],
  ["myers-daly", "Charles W. Myers and John W. Daly", "Charles Myers John Daly", "poison frogs"],
  ["poliak", "Daniel Poliak", "| Chromaphyosemion Cameroon Killi Club de France CCMPT 84"],
];
/** The same for /illustrators (data/illustrators.json). */
export const ILLUSTRATORS: [string, string, string?][] = [
  ["burkhardt", "Jacques Burkhardt", "Jacob Burkhardt"],
  ["keiga", "Kawahara Keiga", "| Siebold Japan"],
  ["green", "J. Green", "James Green | Boulenger Nile"],
  ["smit", "Pierre Jacques Smit", "Peter Smit | Boulenger Nile"],
  ["day", "Francis Day and his artists", "George Henry Ford Mintern Achilles Griesbach | India"],
  ["denton", "Sherman Foote Denton", "| New York trout"],
  ["lesueur", "Charles Alexandre Lesueur", "Le Sueur | New Harmony suckers"],
  ["todd", "H. L. Todd", "| National Museum Washington"],
  ["baldwin", "Albertus Hutchinson Baldwin", "| Texas rivers"],
  ["fishcommission", "Artists of the United States Fish Commission", "| bulletin"],
  ["ford", "George Henry Ford", "| British Museum Zanzibar"],
  ["jobin", "Jobin", "| Madagascar"],
  ["oudart", "Paul-Louis Oudart", "| Titicaca Amazon"],
  ["barraband", "Jacques Barraband", "| poison frog"],
  ["spix", "Artists of Spix’s Brazilian journey", "| poison frogs"],
  ["fitzinger", "Artists of Fitzinger’s picture atlas", "| poison frog"],
  ["richard", "John H. Richard", "| Chile naval expedition poison frog"],
  ["mintern", "Robert Mintern", "| poison frog lithographer"],
];
const ONLY_KILLIFISH = new Set(["eberl"]); // no other fishes of theirs are online

/** address, title, what it is, and other words it is looked for by. */
const PAGES: [string, string, string, string][] = [
  ["/collector", "Historical collectors and collections", "Who caught the fishes, mussels, crayfishes and poison frogs, who named them and who drew them", "illustrator illustrators artist artists drawing drawings illustration mussel mussels crayfish frog killifish fish collector collectors people killi cichlid history"],
  ["/ichthyologists", "Ichthyologists", "Who named the fishes: from Linnaeus and Bloch to Trewavas and Kottelat, and who sent them the specimens", "ichthyologist author authors described named fishes museum curator type specimens"],
  ["/collector?role=illustrators", "Historical drawings of fishes and frogs", "The illustrators, and a picture of every species that has a drawing", "poison dart frog frogs illustration illustrations illustrated picture pictures art painting paintings watercolour watercolor illustrator illustrators drawing drawings"],
  ["/collector#before", "Before collections", "The fish books before Linnaeus: Belon, Rondelet, Salviani, Gessner, Willughby and Ray, Artedi", "guillaume rondelet pierre belon ippolito salviani conrad gessner gesner francis willughby john ray peter artedi 1554 1686"],
  ["/killi-names", "Old killifish names", "What Haplochilus, Roloffia or Rivulus is called today", "history genus genera split synonym killi"],
  ["/genus", "Find a genus", "All species of a genus, and those that once carried its name", "genera genus species list"],
  ["/bag", "What’s behind the name on the bag?", "A killifish label, and the river it came from", "killifish killi label location code"],
  ["/river", "Find a river", "What lives in a river", "rivers"],
  ["/lakes", "Lakes and Reservoirs", "What lives in a lake, on which shores, and what lived in a river before it was dammed", "lake lakes reservoir reservoirs dam dams shoreline shore endemic great rift crater"],
  ["/museum", "Museums", "Who keeps the first specimens, who worked there and who collected them", "museum museums institution collection collections natural history tervuren smithsonian type specimens"],
  ["/publication", "Publications on the fishes", "Books and papers that named species, with their authors, species and journeys", "publication publications book books paper papers literature original description reference"],
  ["/habitat", "Habitat and Biotope Explorer", "A species' home: seasons, land, satellite pictures, its neighbors and collecting places", "habitat biotope aquarium climate dry season rain satellite locality microhabitat"],
  ["/compare", "Compare species side by side", "Two or three species: shared rivers, climate, and how good their records are", "comparison versus overlap jaccard sorensen niche record quality uncertainty side"],
  ["/papers", "Recover species data from papers", "A paper's species list, today's names, and what GBIF lacks", "paper pdf literature darwin core dwc synonym checklist publication"],
  ["/story-maker", "Make a map story", "A few map views with your own words", "stories maker own"],
];

/** 2027-01-01: lakes with a page. One of the very name typed stands among the best matches: with the word lake before all ("Lake
 *  Victoria" led to a river basin on its shore first), without it after the fishes, rivers and countries of that name ("Nicaragua"). */
const lakeItems = (query: string): GsItem[] => lakePageHits(query).map((l) => ({ group: "pages", label: l.label, detail: l.detail, act: { type: "url", url: l.url }, ...(l.asked ? { lead: true } : {}), ...(l.exact ? { best: l.asked ? -1 : 2.5 } : {}) }) as GsItem);

const callsThem = (also?: string): string => (also || "").split("|")[0];

/** Every word typed is a whole word of the text: "Scheel", not "cost". */
function named(text: string, query: string): boolean {
  const words = fold(text).split(" ");
  return fold(query).split(" ").every((w) => words.includes(w));
}

/** The pages and collectors a query names: whole words or their beginnings only, collectors first. */
export function pageHits(query: string, limit: number): GsItem[] {
  if (fold(query).length < 3) return [];
  const item = (label: string, detail: string, url: string, lead: boolean): GsItem =>
    ({ group: "pages", label, detail, act: { type: "url", url }, ...(lead ? { lead } : {}) });
  const asked = ([, name, also]: [string, string, string?, string?]) => matchLevel(name, query) >= 2 || Boolean(also && matchLevel(also, query) >= 2);
  const people = COLLECTORS.filter(asked)
    .map(([id, name, also]) => item(name, `${ONLY_KILLIFISH.has(id) ? "Killifish collector" : "Fish collector"}: what they found, where and when`, `/collector?who=${id}`,
      named(`${name} ${callsThem(also)}`, query)));
  const authors = ICHTHYOLOGISTS.filter(asked)
    .map(([id, name, also, life]) => item(name, life ? `The people behind the ${life}` : "Ichthyologist: the fishes they named, and where these came from", `/ichthyologists?who=${id}`, named(`${name} ${callsThem(also)}`, query)));
  const drew = ILLUSTRATORS.filter(asked)
    .map(([id, name, also]) => item(name, "Illustrator: the fishes they drew, and where", `/illustrators?who=${id}`, named(`${name} ${callsThem(also)}`, query)));
  const pages = PAGES.filter(([, title, , words]) => matchLevel(`${title} ${words}`, query) >= 2)
    .map(([url, title, what]) => item(title, what, url, /\bcollectors?\b/.test(fold(query)) || matchLevel(title, query) === 3));
  const all = [...lakeItems(query), ...people, ...authors, ...drew, ...pages];
  return [...all.filter((h) => h.lead), ...all.filter((h) => !h.lead)].slice(0, limit); // "Eigenmann": Carl and Rosa before the journey he sent
}
