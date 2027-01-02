// 2026-12-15: one search box in the header for the whole site: species, genera and families (this map, then the
// other maps), maps, countries and states, map stories, and the record localities of this map. Pure helpers
// (unit-tested in tests/globalsearch.test.mts); app.ts wires the box, loads the other maps' species lists once three
// letters are typed, and carries out the chosen result.
import { INTERNAL_MAPS } from "./publicmaps.ts";
import { unitDetail } from "./huc8.ts";

export interface GsItem {
  group: "filtered" | "species" | "pages" | "maps" | "places" | "basins" | "watersheds" | "stories" | "localities";
  label: string;
  detail: string;
  italic?: boolean;
  act: any; // what choosing it does: {type: "taxon", label} | {type: "url", url} | {type: "map", id} | {type: "country", code} | {type: "locality", q}
  /** asked for by its name: its group goes first */
  lead?: boolean;
  /** a map of a group in a place, read from a line that is a species' own name too: after the species */
  after?: boolean;
  /** what the line may stand for, when nothing has that name (oldpairs.ts): never opened by itself, and after what does */
  guess?: boolean;
  /** 2027-01-01: a smaller river: the basin that opens bears another name (basinnames.ts) */
  small?: string;
  /** 2026-12-28: bears the very name typed (markBest): stands above all groups, the lowest number first */
  best?: number;
  /** 2027-01-01: the name this row stands for, where its label says more ("Aphyosemion: genus page") */
  named?: string;
  /** 2027-01-02: the countries (ISO 3166) and US states ("US-TX") of a river basin, for "Guadalupe River Texas" */
  at?: string[];
  /** a genus that the row puts on the map */
  genus?: boolean;
}

export const GROUP_TITLES: Record<string, string> = {
  best: "Best match",
  filtered: "Species of a place", species: "Species, genera and families", pages: "Collectors and pages", maps: "Maps", places: "Countries and states", basins: "River basins", watersheds: "US watersheds (HUC-8)", stories: "Map stories",
  localities: "Places in this map's records",
};
/** Test copies of another map, which no page and no search offers; their own address still opens them. */
export const LIFE_SKIP = INTERNAL_MAPS;

const ORDER = ["filtered", "species", "pages", "maps", "places", "basins", "watersheds", "stories", "localities"];

/** 2026-12-25: what a text folds to, kept: every key typed in a search box compares the line with tens of thousands of names. */
interface Folded { text: string; words: string[]; stems: string[] | null }
const KEPT_MOST = 200_000; // then it starts again, so that a page left open does not grow
const kept = new Map<string, Folded>();

function folded(text: any): Folded {
  const raw = String(text ?? "");
  let f = kept.get(raw);
  if (!f) {
    const plain = raw.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (kept.size >= KEPT_MOST) kept.clear();
    f = { text: plain, words: plain.split(" "), stems: null };
    kept.set(raw, f);
  }
  return f;
}

/** Lower case, accents removed, punctuation to spaces. */
export function fold(text: any): string {
  return folded(text).text;
}

// plural or singular: "loach" finds "loaches", "loaches" finds "loach"
const stemsOf = (f: Folded): string[] => (f.stems ??= f.words.map((w) => w.replace(/(es|s)$/, "")));

/** How well `text` matches the query: 3 the whole text, 2 every query word starts a word of the text, 1 the
 * query appears inside it, 0 no match. */
export function matchLevel(text: any, query: string): number {
  const t = folded(text);
  const q = folded(query);
  if (!q.text || !t.text) return 0;
  if (t.text === q.text) return 3;
  if (q.words.every((w) => t.words.some((x) => x.startsWith(w)))) return 2;
  if (stemsOf(q).every((w) => w.length >= 3 && stemsOf(t).includes(w))) return 2;
  return t.text.includes(q.text) ? 1 : 0;
}

/** 2026-12-21: look for HUC-8 watersheds only on a map that reaches the US, and only for 2–8 digits (a code's start)
 * or 3+ letters (a name), so that other queries never wait for the watershed list or show an empty group. */
export function wantsWatersheds(query: string, mapReachesUS: boolean): boolean {
  if (!mapReachesUS) return false;
  const q = String(query || "").trim();
  const digits = q.replace(/[\s-]/g, "");
  return /^\d{2,8}$/.test(digits) || (/[a-z]/i.test(q) && q.replace(/[^a-z]/gi, "").length >= 3);
}

/** HUC-8 hits (huc8.ts searchUnits) as search results: name, then code and states. */
export function watershedItems(hits: { code: string; name: string; states: string; bbox: number[] }[], limit: number): GsItem[] {
  return (hits || []).slice(0, limit).map((h) => ({ group: "watersheds" as const, label: h.name || h.code,
    detail: unitDetail(h), act: { type: "huc", hit: h } }));
}

/** The keyboard hint for the search box: ⌘K on Apple devices, Ctrl K elsewhere. */
export function searchKeyHint(platform: string): string {
  return /mac|iphone|ipad|ipod/i.test(String(platform || "")) ? "⌘K" : "Ctrl K";
}

/** Maps of the catalog matching the query by title (best), id, theme or description. */
export function mapHits(datasets: any[], query: string, currentId: string, limit: number): GsItem[] {
  const scored: [number, any][] = [];
  for (const d of datasets || []) {
    if (!d || !d.id) continue;
    const s = Math.max(matchLevel(d.title, query) * 3, matchLevel(d.id, query) * 2, matchLevel(d.theme, query),
      matchLevel(d.description, query) >= 2 ? 1 : 0);
    if (s > 0) scored.push([s, d]);
  }
  scored.sort((a, b) => b[0] - a[0] || String(a[1].title).localeCompare(String(b[1].title)));
  return scored.slice(0, limit).map(([, d]) => ({ group: "maps", label: String(d.title || d.id),
    detail: d.id === currentId ? "this map" : String(d.theme || ""), act: { type: "map", id: String(d.id) } }));
}

/** The species, genera and families a story's map shows, from its address (taxon=species:…,genus:…). */
export function taxaOfStory(view: string): string[] {
  try { return String(new URLSearchParams(String(view || "").split("?")[1] || "").get("taxon") || "").split(",").map((t) => t.split(":")[1] || "").filter(Boolean); } catch (_err) { return []; }
}

/** The names that a line stands for: itself, and the fishes whose everyday name or synonym it is ("guppy": Poecilia reticulata), from the rows found. */
export function meantBy(query: string, rows: { label: string; kind: string; detail?: string }[]): string[] {
  const q = fold(query);
  return [query, ...(rows || []).filter((r) => fold(r.label) === q).flatMap((r) => {
    const m = /^(?:common name|synonym) of (.+)$|^trade\/common name → (.+)$/.exec(String(r.detail || ""));
    return m ? (m[1] || m[2]).split(", ") : [];
  })];
}

/** Stories by headline or title (best), then by the species their map shows (`meant`: meantBy), then by their one-line lede. `titleOf(id)` gives a
 *  story's plain title, `viewOf(id)` the address of its map. */
export function storyHits(groups: any[], titleOf: (id: string) => string, query: string, limit: number, viewOf: (id: string) => string = () => "", meant: string[] = [query]): GsItem[] {
  const names = new Set(meant.map(fold).filter((n) => n.length > 2));
  const scored: [number, GsItem][] = [];
  for (const g of groups || []) {
    for (const s of (g && g.stories) || []) {
      const title = String(s.headline || titleOf(String(s.id)) || s.id);
      // a genus typed also finds the stories of its species, not the other way round
      const shown = taxaOfStory(viewOf(String(s.id))).find((t) => names.has(fold(t)) || names.has(fold(t.split(" ")[0])));
      const sc = Math.max(matchLevel(title, query) * 2, shown ? 3 : 0, matchLevel(s.lede, query) >= 2 ? 1 : 0);
      if (sc > 0) scored.push([sc, { group: "stories", label: title, detail: [String(g.question || ""), shown ? `shows ${shown}` : ""].filter(Boolean).join(" · "), act: { type: "url", url: `${s.full ? "/how-to" : "/stories"}#${encodeURIComponent(String(s.id))}` } }]);
    }
  }
  scored.sort((a, b) => b[0] - a[0] || a[1].label.localeCompare(b[1].label));
  return scored.slice(0, limit).map(([, it]) => it);
}

/** "panama tetra" as a list shows it: "Panama tetra". */
export const capital = (name: string): string => name.charAt(0).toUpperCase() + name.slice(1);

/** 2027-01-01: the way to a genus without a map first (Ken). */
export const genusPageItem = (name: string, old = false): GsItem => ({ group: "species", label: `${name}: genus page`, named: name,
  detail: old ? "an old name: what its species are called today" : "what it is, and every species in a list", act: { type: "url", url: `/genus?name=${encodeURIComponent(name)}` } });
const GENUS_PAGES = 2; // "aph" begins several genera

/** 2027-01-01: adds the page of each genus found beside the row that puts it on the map: after it, or before it where no map is open
 *  (`first`). `names`: every genus, also old ones and those on no map (genuslinks.ts), for a name typed in full. */
export function withGenusPages(items: GsItem[], query: string, names: { now: Set<string>; old: Set<string>; killi?: Set<string> } | null, first: boolean): GsItem[] {
  const q = fold(query), found = items.filter((i) => i.genus && fold(i.label).startsWith(q)).slice(0, GENUS_PAGES);
  const out = items.flatMap((i) => (!found.includes(i) ? [i] : first ? [genusPageItem(i.label), i] : [i, genusPageItem(i.label)]));
  const typed = q.charAt(0).toUpperCase() + q.slice(1);
  if (!found.some((i) => i.label === typed) && (names?.now.has(typed) || names?.old.has(typed))) out.unshift({ ...genusPageItem(typed, !names!.now.has(typed)), named: undefined }); // not the best match: "Argentina" and "Columbia" were genera too
  // 2027-01-02: an old genus of killifish: what became of it
  if (names?.killi?.has(typed) && !names.now.has(typed)) out.splice(1, 0, { group: "species", label: `${typed} in the history of killifish names`, detail: "what its species are called today, and how specialists differ", act: { type: "url", url: `/killi-names?q=${encodeURIComponent(typed)}` } });
  return out;
}

/** Species, genera and families: one row per name, the maps that have it in the detail. On this map it selects
 * the taxon; otherwise it opens the first other map with it selected (`linkOf` builds that address). `every`: all fishes
 * are shown together, so no map is "this map" and each is named. */
export function speciesItems(rows: { label: string; kind: string; detail?: string; hint?: string; maps: { id: string; title: string }[] }[], currentId: string,
  linkOf: (mapId: string, kind: string, label: string) => string, limit: number, every = false): GsItem[] {
  const out: GsItem[] = [];
  for (const r of rows || []) {
    if (out.length >= limit) break;
    const here = r.maps.some((m) => m.id === currentId);
    const others = r.maps.filter((m) => m.id !== currentId);
    const named = every ? r.maps : others;
    const names = named.slice(0, 3).map((m) => m.title).join(", ") + (named.length > 3 ? ` and ${named.length - 3} more` : "");
    // 2026-12-24: a common name or a synonym says whose it is
    const kind = /^((common name|synonym) of|trade\/common name) /.test(r.detail || "") ? r.detail : r.kind;
    const why = r.hint ? `${r.hint} · ` : ""; // 2026-12-26: a name that is not the one typed says why it is here
    const detail = why + (here && !every ? `${kind} · this map${others.length ? `; also on ${names}` : ""}` : `${kind} · on ${names}`);
    const act = here || !others.length ? { type: "taxon", label: r.label } : { type: "url", url: linkOf(others[0].id, r.kind, r.label) };
    out.push({ group: "species", label: r.kind === "common" ? capital(r.label) : r.label, detail, italic: r.kind === "species" || r.kind === "genus" || r.kind === "synonym" || r.kind === "subspecies", act, ...(r.kind === "genus" ? { genus: true } : {}), ...(r.hint?.startsWith("a guess") ? { guess: true } : {}) });
  }
  return out;
}

/** Countries and states with records on this map (rows from countrymulti.browsePlaces). `pageOf`: over all fishes, each leads
 *  to the page of all its fishes. */
export function placeItems(rows: any[], limit: number, pageOf?: (code: string) => string): GsItem[] {
  return (rows || []).slice(0, limit).map((c: any) => ({ group: "places", label: String(c.name),
    detail: `${c.kind === "state" ? `${c.type || "State"} · ${c.countryName || ""} · ` : ""}${Number(c.species_count || 0).toLocaleString("en-US")} species ${pageOf ? "of fish" : "on this map"}`,
    act: pageOf ? { type: "url", url: pageOf(String(c.code)) } : { type: "country", code: String(c.code) } }));
}

const BEST_PLACES = 2; // four countries have a state called Amazonas

/** 2026-12-28: marks what bears the very name typed: fishes first ("betta"), then the river ("Mississippi": riverask.ts
 *  namedRivers marks a great river itself), then countries and states. People and pages are never marked: a word of their
 *  description put John Latendresse first for "Tennessee". */
export function markBest(items: GsItem[], query: string): GsItem[] {
  const q = fold(query);
  if (!q) return items;
  let places = 0;
  return items.map((it) => {
    if (it.best !== undefined || it.guess || fold(it.named ?? it.label) !== q) return it;
    if (it.group === "species") return { ...it, best: 0 };
    if (it.small) return { ...it, best: 3 }; // 2027-01-01: after species, great rivers and countries of that name, before mere likenesses
    if (it.group === "places" && places++ < BEST_PLACES) return { ...it, best: 2 };
    if (it.group === "watersheds") return { ...it, best: 3 }; // 2027-01-02: "Middle Guadalupe" stood below the Guadalupe of Mexico
    return it;
  });
}

/** 2027-01-02: people found only by a word about them, not by their name, wait until every map has answered: for a moment Daniel Poliak was the only
 *  answer to "Chromaphyosemion". */
export const withoutMentions = (items: GsItem[]): GsItem[] => items.filter((i) => i.group !== "pages" || i.lead || i.best !== undefined);

/** Results in display order: what bears the very name typed (markBest), then each group under its title (a collector or page asked for by name goes first); the flat list is what the arrow keys walk. */
export function arrange(all: GsItem[]): { key: string; title: string; items: GsItem[] }[] {
  const best = all.filter((i) => i.best !== undefined).sort((a, b) => a.best! - b.best!);
  const items = all.filter((i) => i.best === undefined);
  // 2026-12-25: "Mexican tetra" is first of all a fish; "tetras in Mexico" is a map (groupplace.ts marks which)
  const guessed = items.some((i) => i.guess) && items.every((i) => i.group !== "species" || i.guess);
  const order = guessed ? [...ORDER.filter((x) => x !== "species" && x !== "localities"), "species", "localities"] : items.some((i) => i.group === "filtered" && i.after) ? ["species", "filtered", ...ORDER.filter((g) => g !== "species" && g !== "filtered")]
    : items.some((i) => i.lead) ? ["pages", ...ORDER.filter((g) => g !== "pages")] : ORDER;
  const top = { key: "best", title: GROUP_TITLES.best, items: best };
  const groups = order.map((g) => ({ key: g, title: GROUP_TITLES[g], items: items.filter((i) => i.group === g) }));
  return [top, ...groups].filter((g) => g.items.length);
}

/** The address of the shared Stories page, a map or a taxon link: kept on this site, never another one. */
export function safeUrl(url: string, origin: string): string {
  try {
    const u = new URL(url, origin);
    return u.origin === origin ? u.toString() : "";
  } catch (_err) {
    return "";
  }
}

/** 2026-12-25: runs the last thing asked for once the browser has drawn: the letter just typed appears at once, and letters
 *  typed quickly are looked up together. `now` runs what still waits, for an Enter pressed right after the last letter. */
export function afterDrawing(): { ask: (run: () => void) => void; now: () => void } {
  let run: (() => void) | null = null;
  let timer: any = null;
  const now = () => { clearTimeout(timer); const r = run; run = null; r?.(); };
  return { now, ask: (next) => {
    run = next;
    clearTimeout(timer);
    // a tab in the background gets no frames: the time alone starts it there
    timer = setTimeout(now, 90);
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => { if (run === next) { clearTimeout(timer); timer = setTimeout(now, 20); } });
  } };
}

/** 2027-01-02: what a visitor leaves half done goes with the page: after Back the last word stood in the search box, its list and
 *  the menu of maps were open over another view. Run as the page is left, also into the browser's memory of pages, and when it comes back. */
export function onLeaving(clear: () => void): void {
  window.addEventListener("pagehide", clear);
  window.addEventListener("pageshow", (e: any) => { if (e.persisted) clear(); });
}

/** 2027-01-02: a line of signs alone ("???"): nothing to look for, in no map and no place name. */
export const onlySigns = (q: string): boolean => Boolean(String(q || "").trim()) && !/[\p{L}\p{N}]/u.test(q);
export const ONLY_SIGNS = "Type letters or numbers: the name of a river, a species or a country.";
