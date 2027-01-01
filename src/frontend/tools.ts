// 2026-12-24: the Tools menu: the site's tools by what they are for, in one place. Each was two to four clicks deep. A tool
// that needs a species or two river basins first asks for them on the map, one step at a time (toolStep). app.ts opens
// them; ?tool=<id> in an address does the same. Unit-tested in tests/tools.test.mts.

export type ToolId = "habitat" | "compare" | "with" | "screen" | "basins" | "countries" | "list" | "web" | "gaps" | "points" | "digitise" | "satellite" | "new" | "together" | "story" | "bag" | "collectors" | "killicollectors" | "names" | "genus";

export interface Tool { id: ToolId; title: string; what: string; group: string; href?: string }

/** The Fish Taxonomy Highlighter in the Chrome Web Store. The .html pages carry the same address (tests/tools.test.mts). */
export const EXTENSION_URL = "https://chromewebstore.google.com/detail/fish-taxonomy-highlighter/keeaclfhfkembbiknmfgieingaikolkk";

// 2026-12-26: grouped by what a visitor wants to do, and with the two findings that stood only far down a species page
export const TOOLS: Tool[] = [
  { id: "habitat", group: "Understand a species", title: "Habitat and Biotope Explorer", what: "A species’ home on one page: rain and dry season, land, satellite pictures, the fishes of the same river, and where it was collected." },
  { id: "genus", group: "Understand a species", title: "Look up a genus", what: "All species of a genus on one page, without a map first; old genera too, such as Haplochilus." },
  { id: "compare", group: "Understand a species", title: "Compare species side by side", what: "Two or three fishes: shared river basins, climate and land, how good their records are, and tables with settings and sources." },
  { id: "with", group: "Understand a species", title: "See what is found with it", what: "The species of its group recorded in most of the same river basins." },
  { id: "screen", group: "Understand a species", title: "Screen an invasive species", what: "Where the climate would suit it, which basins lie downstream, and how it has spread." },
  { id: "together", group: "Understand a species", title: "See two groups on one map", what: "Mussels over the fishes that carry their young, or a predator over its prey." },
  { id: "basins", group: "Compare places", title: "Compare two river basins", what: "Shared species, climate and habitat, side by side." },
  { id: "countries", group: "Compare places", title: "Compare countries", what: "Species found in all of them, in any, or in only one." },
  { id: "satellite", group: "Compare places", title: "See the land by date", what: "NASA satellite pictures of one day, or two days compared: floods, dry seasons, burns." },
  { id: "gaps", group: "Find what is missing", title: "Find sampling gaps", what: "Basins with few records whose neighbors on the river have many." },
  { id: "new", group: "Find what is missing", title: "See what is new", what: "Records that reached this map since its last release." },
  { id: "list", group: "Recover data from papers", title: "Check a paper or species list", what: "Open a PDF or paste names: which species GBIF has no record of in that river basin, old names, spelling, and a Darwin Core table." },
  { id: "digitise", group: "Recover data from papers", title: "Digitize a published map", what: "Turn the symbols on a map from a paper into points with their source." },
  { id: "points", group: "Recover data from papers", title: "Check your own localities", what: "Your list of places on the map, each with its basin. It stays in this browser." },
  { id: "web", group: "Recover data from papers", title: "Install the Chrome extension", what: "Recommended, free: the Fish Taxonomy Highlighter marks fish names on web pages and in PDFs as you read. Opens the Chrome Web Store.",
    href: EXTENSION_URL },
  { id: "story", group: "Tell a story", title: "Make a map story", what: "A few map views with your own words, shared as one link. No account needed." },
  { id: "collectors", group: "People and collections", title: "Historical collectors and collections", what: "Who caught the fishes and who named them, by kind of fish: Bates, Scheel, Günther, Trewavas and many more." },
  { id: "killicollectors", group: "Killifish specialist tools", title: "Killifish collectors", what: "Scheel, Roloff, Radda and more: what they found, where and when." },
  { id: "bag", group: "Killifish specialist tools", title: "What’s behind the name on the bag?", what: "For killifish keepers: a label such as Fp. gardneri Makurdi, and the river, seasons and neighbors of that place." },
  { id: "names", group: "Killifish specialist tools", title: "Old killifish names", what: "How Haplochilus, Fundulus, Roloffia, Cynolebias and Rivulus were split, and what an old name is called today." },
];

/** ?tool=menu: the menu itself, as the other pages of the site link to it (2026-12-26). */
export const asksForMenu = (search: string): boolean => new URLSearchParams(search || "").get("tool") === "menu";

const IDS = new Set<string>(TOOLS.filter((t) => !t.href).map((t) => t.id));

/** The tool an address asks for (?tool=screen), or "". */
export function toolOfAddress(search: string): ToolId | "" {
  const id = new URLSearchParams(search || "").get("tool") || "";
  return IDS.has(id) ? (id as ToolId) : "";
}

/** An example for the screening tool, for a visitor with no species in mind. */
export const SCREEN_EXAMPLE = { name: "northern snakehead", href: "/?dataset=gouramis-snakeheads&taxon=species:Channa%20argus&tool=screen" };

/** An example for the tool that opens a species' report. */
export const SPECIES_EXAMPLE = { name: "cardinal tetra", key: "4CPDX", dataset: "characiformes" };

/** Where a tool that waits is kept (sessionStorage). */
export const TOOL_KEY = "bm.tool";
const WAIT_MS = 10 * 60 * 1000; // a tool that still waits for its species or basin after this is forgotten

/** What is kept while a tool waits (another map means another page load). */
export function waitingText(id: ToolId, now: number): string {
  return JSON.stringify({ id, at: now });
}

export function waitingTool(raw: string | null, now: number): ToolId | "" {
  try {
    const w = JSON.parse(raw || "null");
    return w && IDS.has(w.id) && now - Number(w.at) >= 0 && now - Number(w.at) < WAIT_MS ? w.id : "";
  } catch (_err) {
    return "";
  }
}

export interface ToolNow { species: string; selected: number; pinned: string; basin: string; sameBasin: boolean }

/** The next step of a tool that needs something chosen: "ready", or what to ask for. */
export function toolStep(id: ToolId, now: ToolNow): { step: "ready" | "species" | "first" | "pin" | "second"; say: string } {
  if (id === "screen") {
    if (now.species) return { step: "ready", say: `${now.species}: use Spread over time, Downstream basins at risk and the climate search in the panel.` };
    return { step: "species", say: now.selected > 1 ? "Screening works on one species at a time. Type its name in the search at the top." : "Which species? Type its name in the search at the top." };
  }
  if (id === "with") { // 2026-12-26: it stands in the species' report
    if (now.species) return { step: "ready", say: "" };
    return { step: "species", say: now.selected > 1 ? "This looks at one species at a time. Type its name in the search at the top." : "Which species? Type its name in the search at the top." };
  }
  if (id === "basins") {
    if (now.pinned) return now.basin && !now.sameBasin
      ? { step: "ready", say: "" }
      : { step: "second", say: `First basin: ${now.pinned}. Now click a second basin on the map.` };
    return now.basin ? { step: "pin", say: "" } : { step: "first", say: "Click the first river basin on the map." };
  }
  return { step: "ready", say: "" };
}

/** The menu's cards, by group; `has` leaves out what the open map cannot do. */
export function toolsHtml(has: (id: ToolId) => boolean, esc: (s: any) => string): string {
  const groups = [...new Set(TOOLS.map((t) => t.group))];
  return groups.map((g) => {
    const list = TOOLS.filter((t) => t.group === g && has(t.id));
    return list.length ? `<section${/^Killifish/.test(g) ? ` class="tools-special"` : ""}><h3>${esc(g)}</h3><ul>${list.map((t) => t.href ? `<li><a class="tool-card" href="${esc(t.href)}" target="_blank" rel="noopener noreferrer"><strong>${esc(t.title)} ↗</strong><span>${esc(t.what)}</span></a></li>` : `<li><button type="button" class="tool-card" data-tool="${t.id}"><strong>${esc(t.title)}</strong><span>${esc(t.what)}</span></button></li>`).join("")}</ul></section>` : "";
  }).join("");
}
