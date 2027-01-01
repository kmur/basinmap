// 2027-01-01: the kinds of lake in words, and the filters of /lakes. A lake may be several things at once (a natural lake whose level
// is regulated), and what no source says is left open. Values: `class` in data-pipeline/lake_registry.json. Tested in tests/lakelist.test.mts.
import { fold } from "./globalsearch.ts";
import type { Kinds, Lake, LakeCard, LakeGroup, LakeList, LakePages } from "./lakedata.ts";

export const KIND_WORDS: Record<keyof Kinds, { ask: string; values: Record<string, string> }> = {
  origin: { ask: "Natural or made", values: { natural: "Natural", regulated: "Level managed by people", reservoir: "Reservoir", "inland-sea": "Inland sea", changed: "Much changed by people" } },
  formed: { ask: "How it formed", values: { tectonic: "Movements of the Earth’s crust", crater: "Volcanic crater", glacial: "Glaciers", floodplain: "Floodplain", volcanic: "Dammed by lava or ash", valley: "Dammed river valley", karst: "Dissolved rock", other: "Other or not settled" } },
  water: { ask: "Water", values: { fresh: "Fresh", brackish: "Slightly salty", saline: "Salty", hypersaline: "Saltier than the sea", soda: "Soda lake" } },
  flow: { ask: "Where its water goes", values: { open: "A river leaves it", closed: "No river leaves it", seasonal: "Only at times", regulated: "Through a dam or gates", canal: "A canal joins it to other waters" } },
  time: { ask: "Through the year", values: { permanent: "Open water all year", seasonal: "Swells and shrinks with the seasons", intermittent: "Dries out at times", changed: "Changed much in the past", made: "A lake only since the dam" } },
};

export const country = (code: string) => { try { return new Intl.DisplayNames(["en"], { type: "region" }).of(code) || code; } catch (_err) { return code; } };
const areaOf = (l: LakeCard) => Number(l.facts.find((f) => f.what === "area")?.value) || l.drawn;
const SIZES: [string, string, number, number][] = [["tiny", "Under 10 km²", 0, 10], ["small", "10 to 1,000 km²", 10, 1000], ["large", "1,000 to 10,000 km²", 1000, 1e4], ["huge", "Over 10,000 km²", 1e4, 1e9]];
const DATA: [string, string][] = [["good", "Good: most of a full list has records"], ["partial", "Partial: many gaps, or no full list"], ["few", "Few records"]];

export interface Filter { id: string; ask: string; more: boolean; of: (l: LakeCard) => string[]; options: [string, string][] }
const byClass = (id: string, c: keyof Kinds, more: boolean): Filter => ({ id, ask: KIND_WORDS[c].ask, more, of: (l) => l.class[c] || [], options: Object.entries(KIND_WORDS[c].values) });
export const FILTERS: Filter[] = [
  { id: "region", ask: "Region", more: false, of: (l) => l.region, options: [] },
  byClass("kind", "origin", false), byClass("water", "water", false),
  { id: "country", ask: "Country", more: true, of: (l) => l.countries, options: [] },
  byClass("formed", "formed", true), byClass("flow", "flow", true),
  { id: "size", ask: "Size", more: true, of: (l) => SIZES.filter(([, , a, b]) => areaOf(l) >= a && areaOf(l) < b).map(([id]) => id), options: SIZES.map(([id, t]) => [id, t]) },
  { id: "data", ask: "How complete its records are", more: true, of: (l) => [l.counts.data], options: DATA },
  { id: "only", ask: "Species found only there", more: true, of: (l) => (l.counts.endemic ? ["1"] : []), options: [["1", "Has some"]] },
  { id: "threatened", ask: "Threatened species", more: true, of: (l) => (l.counts.threatened ? ["1"] : []), options: [["1", "Has some recorded"]] },
];
/** The choices of a filter that some lake fits, with how many. */
export function optionsOf(f: Filter, lakes: LakeCard[]): [string, string, number][] {
  const n = new Map<string, number>();
  for (const l of lakes) for (const v of f.of(l)) n.set(v, (n.get(v) || 0) + 1);
  const all: [string, string][] = f.options.length ? f.options : [...n.keys()].map((v): [string, string] => [v, f.id === "country" ? country(v) : v]).sort((a, b) => a[1].localeCompare(b[1]));
  return all.filter(([v]) => n.has(v)).map(([v, t]) => [v, t, n.get(v)!]);
}

/** Collections: lakes that belong together by place, and two that follow from the kinds alone. Being in one says nothing of a shared history. */
export interface Collection { slug: string; name: string; note: string; s?: string; names: string[]; has: (l: LakeCard) => boolean }
export const collections = (doc: LakeList): Collection[] => [
  ...doc.groups.map((g: LakeGroup): Collection => ({ slug: g.slug, name: g.name, note: g.note, s: g.s, names: g.names, has: (l: LakeCard) => g.members.includes(l.id) })),
  { slug: "crater-lakes", name: "Crater lakes", note: "Lakes in the craters of volcanoes. Small, closed in and often with species of their own. Each has a history of its own.", names: [], has: (l: LakeCard) => Boolean(l.class.formed?.includes("crater")) },
  { slug: "reservoirs", name: "Reservoirs", note: "Lakes that people made by damming a river. Their pages keep what lived in the river before apart from what is recorded since.", names: ["dams"], has: (l: LakeCard) => Boolean(l.class.origin?.includes("reservoir")) },
  { slug: "salt-and-soda-lakes", name: "Salt and soda lakes", note: "Lakes whose water is saltier than a river’s, most of them because no river leaves them.", names: [], has: (l: LakeCard) => Boolean(l.class.water?.some((w: string) => w !== "fresh")) },
].filter((c: Collection) => doc.lakes.some(c.has));

export const matches = (l: LakeCard, q: string, groups: Collection[] = []) => {
  const w = fold(q).split(" ").filter(Boolean), kinds = (Object.keys(l.class) as (keyof Kinds)[]).flatMap((k) => l.class[k]!.map((v) => KIND_WORDS[k].values[v]));
  const text = fold([l.name, ...l.names, l.type, ...l.region, ...l.countries.map(country), ...kinds, ...groups.filter((g) => g.has(l)).flatMap((g) => [g.name, ...g.names])].filter(Boolean).join(" "));
  return w.every((x) => text.includes(x));
};

/** The lakes that fit what the address asks: ?q=…&region=Africa&kind=reservoir&group=crater-lakes. */
export function pick(doc: LakeList, ask: URLSearchParams): LakeCard[] {
  const all = collections(doc), group = all.find((g) => g.slug === ask.get("group"));
  return doc.lakes.filter((l) => (!group || group.has(l)) && matches(l, ask.get("q") || "", all) && FILTERS.every((f) => !ask.get(f.id) || f.of(l).includes(ask.get(f.id)!)))
    .sort((a, b) => a.name.replace("Lake ", "").localeCompare(b.name.replace("Lake ", "")));
}

/** The kinds of one lake, for the table on its page. */
export const kindRows = (l: Lake): { ask: string; says: string; s: string; n?: string }[] => (Object.keys(KIND_WORDS) as (keyof Kinds)[]).filter((k) => l.class?.[k])
  .map((k) => ({ ask: KIND_WORDS[k].ask, says: l.class[k]!.v.map((v, i) => { const t = KIND_WORDS[k].values[v]; return i ? t[0].toLowerCase() + t.slice(1) : t; }).join("; "), s: l.class[k]!.s, n: l.class[k]!.n }));
export const groupsOf = (pages: LakeList | LakePages, id: string) => pages.groups.filter((g) => g.members.includes(id));
