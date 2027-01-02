// 2026-12-31: what the search boxes share when a name is a river and a fish at once, or nothing of ours: the reaches of a river
// of the very name typed, orders and families that authors split, and fishes that have no map. Pure; tested in tests/searchhelp.test.mts.
import { basinItems, riverWords, type BasinNames } from "./basinnames.ts";
import { fold, type GsItem } from "./globalsearch.ts";
import { outside } from "./outside.ts";
import { SCOPE_TEXT } from "./specieslink.ts";

// --- rivers -------------------------------------------------------------------------------------------------------

/** "Xingu" of "Xingu, 62 km south-east of Altamira", "Upper Suwannee" and "Rio Negro at Manaus". */
export const riverOf = (label: string): string => fold(String(label).replace(/: (the whole (basin|river)|all together)$/, "").replace(/^(Lower|Middle|Upper) /, "")
  .replace(/(, part |, with nearby coast|, \d+ km | (at|near|between|below|above) ).*$/, ""));

/** Does a row of the river search bear the name typed: in its own name, or in the river a US watershed lies on ("Upper Suwannee and Alapaha",
 *  "Suwannee · FL, GA") or the region a reach is known by ("Pantanal · …")? */
export const bearsRiver = (h: { label: string; detail: string }, q: string): boolean => riverWords(q).some((w) => riverOf(h.label) === w || riverOf(String(h.detail).split(" · ")[0]) === w);

/** "sturgeon", "trout": what kinds of fishes are called, in the last word of their everyday names. Rivers are called so too, but the reader means the fish. */
export const fishWord = (q: string, names: string[]): boolean => { const w = fold(q); return Boolean(w) && names.some((n) => { const f = fold(n); return f.endsWith(` ${w}`) && !/ (d[aeo]s?|del|of|the|rio|river) \S+$/.test(f); }); };

/** 2027-01-02: a US basin has its watershed's name; found by its river, it says the river first: "Guadalupe (Middle Guadalupe and Lower San Antonio)". */
const byRiver = (h: GsItem, words: string[]): GsItem => {
  const [river, ...rest] = String(h.detail).split(" · ");
  return !words.includes(riverOf(h.label)) && words.includes(riverOf(river)) && !fold(h.label).startsWith(`${fold(river)} `) ? { ...h, label: `${river} (${h.label})`, detail: rest.join(" · ") } : h;
};

/** Is it one basin under two labels? */
export const sameRow = (a: GsItem, b: GsItem): boolean => (a.act.id && b.act.id ? String(a.act.id) === String(b.act.id) && a.small === b.small : a.act.url && b.act.url ? a.act.url === b.act.url : a.label === b.label);

/** Rivers whose reaches bear the name typed, one reach of each river, to stand above fishes named after them ("Suwannee bass"). */
export function reachesNamed(names: BasinNames | null, q: string, country: (cc: string) => string, fishes: string[], most = 3): GsItem[] {
  const words = riverWords(q).filter((w) => w.length >= 3); // 2027-01-02: "Guadalupe River" is the Guadalupe
  if (!words.length || fishWord(q, fishes)) return [];
  const seen = new Set<string>();
  return basinItems(names, q, "06", 12, country).filter((h) => {
    if (h.small || !bearsRiver(h, q)) return false;
    const river = words.includes(riverOf(h.label)) ? String(h.detail).split(" · ")[0] : `${words[0]} ${h.at?.[0] || ""}`;
    return !seen.has(river) && Boolean(seen.add(river));
  }).slice(0, most).map((h) => ({ ...byRiver(h, words), best: 1 }));
}

/** 2027-01-02: "Guadalupe River Texas", "Rio Negro, Argentina": the rivers of that name in that state or country, the nearest in name first. `said`:
 *  groupplace.ts riverAndWhere, which reads the place at the end of the line. */
export function riversThere(names: BasinNames | null, said: { river: string; code: string } | null, country: (cc: string) => string, limit = 3): GsItem[] {
  if (!names || !said) return [];
  const all = basinItems(names, said.river, "06", 60, country).filter((h) => h.at?.includes(said.code));
  const named = all.filter((h) => bearsRiver(h, said.river));
  return (named.length ? named : all).slice(0, limit).map((h) => ({ ...byRiver(h, riverWords(said.river)), best: 1 }));
}

/** "Mekong at Pakse": the river and the town of a line that could also be read as a group of fishes in a place. */
export function riverAtTown(names: BasinNames | null, q: string, country: (cc: string) => string): GsItem[] {
  const m = /^(.{3,}?) (?:at|near) (.{2,})$/i.exec(String(q || "").trim());
  if (!m || !names) return [];
  const want = fold(q), river = fold(m[1]), town = fold(m[2]), all = basinItems(names, m[1], "06", 400, country).filter((h) => !h.small && riverOf(h.label) === river);
  if (!all.length) return [];
  const exact = all.filter((h) => fold(h.label) === want), there = all.filter((h) => !exact.includes(h) && ` ${fold(h.label)} `.includes(` ${town} `));
  return [...exact, ...there].slice(0, 3);
}

// --- orders and families that the maps do not have as such ---------------------------------------------------------

/** Families that many authors use and the Catalogue of Life of our maps keeps inside another: name, there, map, some of its genera. */
export const SPLIT_FAMILIES: Record<string, [string, string, string]> = {
  danionidae: ["Cyprinidae", "cyprinidae", "danios, rasboras and relatives"], leuciscidae: ["Cyprinidae", "cyprinidae", "minnows, daces and chubs of Europe, northern Asia and North America"],
  xenocyprididae: ["Cyprinidae", "cyprinidae", "East Asian carps such as the grass and silver carp"], acheilognathidae: ["Cyprinidae", "cyprinidae", "bitterlings"],
  gobionidae: ["Cyprinidae", "cyprinidae", "gudgeons"], tincidae: ["Cyprinidae", "cyprinidae", "the tench"], tanichthyidae: ["Cyprinidae", "cyprinidae", "the white cloud minnows"],
};

/** Maps for an order ("Cichliformes") or a family that the Catalogue does not keep apart ("Danionidae"). `orders`: family -> order;
 *  `groups`: every map with its names; the watch list repeats others. */
export function rankHitsOf(q: string, orders: Record<string, string>, groups: { id: string; title: string; entries: { kind: string; label: string; speciesKeys: any[] }[] }[]): GsItem[] {
  const want = fold(q);
  if (want.length < 6 || want.includes(" ")) return [];
  const split = SPLIT_FAMILIES[want], map = split && groups.find((g) => g.id === split[1]);
  if (map && !groups.some((g) => g.entries.some((e) => e.kind === "family" && fold(e.label) === want))) {
    return [{ group: "maps", best: 0, label: want[0].toUpperCase() + want.slice(1), detail: `Family of some authors (${split[2]}); our names keep it in ${split[0]} · on ${map.title}`, act: { type: "url", url: `/?dataset=${encodeURIComponent(split[1])}&taxon=family:${split[0]}` } }];
  }
  const order = [...new Set(Object.values(orders))].filter((o) => fold(o).startsWith(want)).sort((a, b) => a.length - b.length)[0];
  if (!order) return [];
  return groups.filter((g) => g.id !== "invasive-watch").map((g) => ({ g, f: g.entries.filter((e) => e.kind === "family" && orders[e.label] === order) })).filter((x) => x.f.length)
    .map((x) => ({ ...x, n: x.f.reduce((n, e) => n + e.speciesKeys.length, 0) })).sort((a, b) => b.n - a.n).slice(0, 3)
    .map(({ g, f, n }): GsItem => ({ group: "maps", ...(fold(order) === want ? { best: 0 } : {}), label: `${order}: ${g.title.replace(/ \([^)]*\)|:.*$/g, "")}`, detail: `Order · ${n.toLocaleString("en-US")} species${f.length < 4 ? ` of ${f.map((x) => x.label).join(", ")}` : ` in ${f.length} families`} on ${g.title}`,
      act: { type: "url", url: `/?dataset=${encodeURIComponent(g.id)}${f.length < 7 ? `&taxon=${f.map((x) => `family:${encodeURIComponent(x.label)}`).join(",")}` : ""}` } }));
}

// --- fishes without a map -------------------------------------------------------------------------------------------

/** A species or genus typed in full that no map has, from fish-names.json; null for anything else. */
export function offMap(q: string, doc: any): string | null {
  const want = String(q || "").trim().replace(/\s+/g, " ").toLowerCase();
  if (!doc || !doc.species || !/^[a-z-]{3,}( [a-z-]{3,})?$/.test(want)) return null;
  const pair = want.includes(" "), key = pair ? doc.names?.[want] : "";
  const rows = Object.values(doc.species) as [string, number, number][];
  const row = (key && doc.species[key]) || rows.find((r) => (pair ? r[0].toLowerCase() === want : r[0].toLowerCase().startsWith(`${want} `)));
  return row ? (pair ? row[0] : row[0].split(" ")[0]) : null;
}

/** What a box says when it has found nothing. `known`: offMap's answer. */
export function nothingFound(q: string, known: string | null = null): string {
  const typed = String(q || "").trim(), other = outside(typed);
  if (other && !known) return `“${typed}” is an everyday name for ${other[0]} (${other[1]}). None of our maps covers it. ${SCOPE_TEXT}`;
  return `${known ? `${known} is known to science, but none of our maps has records of it.` : `Nothing here is called “${typed}”.`} ${SCOPE_TEXT}`;
}
