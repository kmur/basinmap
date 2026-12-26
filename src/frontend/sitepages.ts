// 2026-12-25: the site's own pages in its search boxes: the collectors, each by name, and the pages that are not
// maps or stories. The names are those of data/collectors.json (tests/sitepages.test.mts holds the two together).
import { fold, matchLevel } from "./globalsearch.ts";
import type { GsItem } from "./globalsearch.ts";

/** id, name, and another way to type it. */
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
  ["malumbres", "Francisco Malumbres"],
  ["berkenkamp", "Heinz Otto Berkenkamp"],
  ["romand", "Raymond Romand"],
  ["eberl", "Wolfgang Eberl"],
  ["brosset", "André Brosset"],
  ["blair", "David Blair"],
  ["bates", "George Latimer Bates"],
];
const EVERY_FISH = new Set(["bates"]); // all fishes, not only killifishes

/** address, title, what it is, and other words it is looked for by. */
const PAGES: [string, string, string, string][] = [
  ["/collector", "Fish collectors", "Who found them: 30 killifish collectors, and G. L. Bates for every kind of fish", "killifish collector collectors people killi"],
  ["/killi-names", "Old killifish names", "What Haplochilus, Roloffia or Rivulus is called today", "history genus genera split synonym killi"],
  ["/bag", "What’s behind the name on the bag?", "A killifish label, and the river it came from", "killifish killi label location code"],
  ["/river", "Find a river", "What lives in a river", "rivers"],
  ["/habitat", "Habitat and Biotope Explorer", "A species' home: seasons, land, satellite pictures, its neighbours and collecting places", "habitat biotope aquarium climate dry season rain satellite locality microhabitat"],
  ["/compare", "Compare species side by side", "Two or three species: shared rivers, climate, and how good their records are", "comparison versus overlap jaccard sorensen niche record quality uncertainty side"],
  ["/papers", "Recover species data from papers", "A paper's species list, today's names, and what GBIF lacks", "paper pdf literature darwin core dwc synonym checklist publication"],
  ["/story-maker", "Make a map story", "A few map views with your own words", "stories maker own"],
];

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
  const people = COLLECTORS.filter(([, name, also]) => matchLevel(name, query) >= 2 || (also && matchLevel(also, query) >= 2))
    .map(([id, name, also]) => item(name, `${EVERY_FISH.has(id) ? "Collector of all kinds of fishes" : "Killifish collector"}: what they found, where and when`, `/collector?who=${id}`,
      named(`${name} ${also || ""}`, query)));
  const pages = PAGES.filter(([, title, , words]) => matchLevel(`${title} ${words}`, query) >= 2)
    .map(([url, title, what]) => item(title, what, url, /\bcollectors?\b/.test(fold(query)) || matchLevel(title, query) === 3));
  return [...people, ...pages].slice(0, limit);
}
