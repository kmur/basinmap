// 2026-12-24: river names for basins (trial areas first). HydroBASINS has codes, not names; /basin-names.json holds a
// hand-checked name per basin, keyed by HYBAS_ID, so a name can be corrected without rebuilding a map. A basin that is
// not in the file keeps its heading as before; a finer basin inside a named one says so. Pure functions, unit-tested in
// tests/basinnames.test.mts; app.ts loads the file and applies the names where a basin is shown.
import { fold, matchLevel, type GsItem } from "./globalsearch.ts";
import { areaWords } from "./huc8.ts";

export interface BasinName {
  id: string; // HYBAS_ID
  pfaf: string; // Pfafstetter code: a finer basin's code starts with it
  level: string; // "03", "06"
  name: string;
  context: string; // the larger river or the sea it drains to
  aliases: string[]; // local names and other spellings, for search
  how?: string; // names made by data-pipeline/basin_names.py: a, b a river; c a coast named from its rivers; d described by place. basin_names_check.py: h by hand, m the river that flows through
  cc?: string; // its country (ISO 3166-1), for search results
  rank?: number; // the made file's order: most land upstream first
}

/** A US basin's name from the USGS HUC-8 watersheds it lies in. */
export interface HucBasinName { name: string; states: string; level: string; }

/** 2026-12-31: a place whose other or former name lives on in the name of a fish ("former" in basin-names.json). */
export interface FormerName {
  at: string[]; // starts of Pfafstetter codes
  word?: string; // only where the basin's own name has this river (names divided by "|"), so not on its side rivers
  said: string; // the names, in a sentence
  names: string[]; // for the search
  source: [string, string]; // its name and address
  fish: [string, string, string, string, [string, string]][]; // name, key and map ("" for a genus), text after the name, source
}

/** 2027-01-01: a river inside a basin that bears another river's name (small-rivers.json): the Mbiné, in a basin of the Ogooué. */
export interface SmallRiver { name: string; id: string; cc: string; km: number; aliases: string[] }

export interface BasinNames { former?: FormerName[]; small?: SmallRiver[]; byId: Map<string, BasinName>; byPfaf: Map<string, BasinName>; huc: Map<string, HucBasinName>; world: Map<string, BasinName>; worldByPfaf: Map<string, BasinName>; }

/** source: "river" checked by hand; "huc" USGS; "matched" a river name matched by the script; "place" described by place. */
export interface ShownName { name: string; context: string; source: "river" | "huc" | "matched" | "place"; }

const text = (v: unknown, max = 120) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** The names file, checked row by row; rows without an ID, a code or a name are left out. */
export function parseBasinNames(doc: any): BasinNames {
  const out: BasinNames = { byId: new Map(), byPfaf: new Map(), huc: new Map(), world: new Map(), worldByPfaf: new Map() };
  if (!doc || doc.schema !== "basinmap-basin-names/1" || !Array.isArray(doc.basins)) return out;
  for (const r of doc.basins) {
    const id = text(r && r.hybas_id, 12);
    const pfaf = text(r && r.pfaf_id, 12);
    const name = text(r && r.name);
    if (!/^\d{10}$/.test(id) || !/^\d{1,12}$/.test(pfaf) || !name) continue;
    const row: BasinName = { id, pfaf, level: String(pfaf.length).padStart(2, "0"), name, context: text(r.context),
      aliases: Array.isArray(r.aliases) ? r.aliases.map((a: unknown) => text(a)).filter(Boolean) : [] };
    out.byId.set(id, row);
    out.byPfaf.set(pfaf, row);
  }
  out.former = (Array.isArray(doc.former) ? doc.former : []).filter((f: any) => f && Array.isArray(f.at) && f.said && Array.isArray(f.names) && Array.isArray(f.source) && Array.isArray(f.fish));
  addFormer(out, out.byId);
  return out;
}

/** What is said of other names at a basin with this code and this name. */
export function formerNames(names: BasinNames | null, pfaf: string, name: string): FormerName[] {
  if (!pfaf || /^Tributary /.test(name)) return [];
  return (names?.former || []).filter((f) => f.at.some((a) => pfaf.startsWith(a)) && (!f.word || new RegExp(`(^|[^\\p{L}])(${f.word})(?!\\p{L})`, "u").test(name)));
}

/** The search finds a basin by those names too. */
function addFormer(names: BasinNames, rows: Map<string, BasinName>): void {
  if (!names.former?.length) return;
  for (const b of rows.values()) for (const f of formerNames(names, b.pfaf, b.name)) b.aliases = [...new Set([...b.aliases, ...f.names])];
}

/** 2026-12-24: adds the names made for every basin in the world (basin-names-world.json). A hand-checked name wins. */
export function addWorldNames(names: BasinNames, doc: any): void {
  if (!doc || doc.schema !== "basinmap-basin-names-world/1" || !Array.isArray(doc.basins)) return;
  doc.basins.forEach((r: any, rank: number) => {
    if (!Array.isArray(r) || !/^\d{10}$/.test(String(r[0])) || !r[2]) return;
    const pfaf = String(r[1]);
    const row: BasinName = { id: String(r[0]), pfaf, level: String(pfaf.length).padStart(2, "0"), name: String(r[2]), context: String((doc.contexts || [])[r[3]] || ""),
      cc: String(r[4] || ""), how: String(r[5] || "d"), aliases: Array.isArray(r[6]) ? r[6].map(String) : [], rank };
    names.world.set(row.id, row);
    names.worldByPfaf.set(pfaf, row);
  });
  addFormer(names, names.world);
}

/** 2027-01-01: adds the smaller rivers, for the search only: no basin is called after them. */
export function addSmallRivers(names: BasinNames, doc: any): void {
  names.small = smallRivers(doc);
}
export const smallRivers = (doc: any): SmallRiver[] => (!doc || doc.schema !== "basinmap-small-rivers/1" || !Array.isArray(doc.rivers) ? [] : doc.rivers)
  .filter((r: any) => Array.isArray(r) && r[0] && /^\d{10}$/.test(String(r[1]))).map((r: any) => ({ name: text(r[0]), id: String(r[1]), cc: text(r[2], 2), km: Number(r[3]) || 0, aliases: Array.isArray(r[4]) ? r[4].map((a: unknown) => text(a)) : [] }));

/** Those of the name typed (`exact`), and those whose name begins so; the longer ones first, as in the file. */
function smallItems(names: BasinNames, query: string, country: (cc: string) => string): { exact: GsItem[]; begin: GsItem[] } {
  const out = { exact: [] as GsItem[], begin: [] as GsItem[] };
  const bare = (v: string) => fold(v).replace(/^(river|rio|riviere|fleuve) (?=\S)/, "").replace(/ river$/, "");
  const want = bare(query);
  if (want.length < 3) return out;
  for (const r of names.small || []) {
    const own = bare(r.name), other = own === want ? "" : r.aliases.find((a) => bare(a) === want) || "";
    const to = own === want || other ? out.exact : want.length > 3 && `${own} `.startsWith(want) ? out.begin : null;
    if (!to || to.length >= 12) continue;
    const at = nameOfBasin(names, { hybas_id: r.id, pfaf_id: names.world.get(r.id)?.pfaf || "" })?.name || "";
    to.push({ group: "basins", label: r.name, detail: [other, at ? `River in the basin “${at}”` : "River", r.cc ? country(r.cc) : ""].filter(Boolean).join(" · "),
      act: { type: "basin", id: r.id, level: "06", name: at || r.name }, small: r.name, at: whereOf(names, r.id, r.cc), ...(to === out.exact ? { named: query } : {}) });
  }
  return out;
}

/** The smaller rivers among the basins found: behind the basins called just that, before those that only resemble it. */
function withSmall(names: BasinNames, hits: GsItem[], query: string, limit: number, country: (cc: string) => string): GsItem[] {
  if (!names.small?.length) return hits;
  const q = fold(query).replace(/^(river|rio) (?=\S)/, "").replace(/ (river|basin|watershed)$/, "");
  const called = (h: GsItem) => fold(stemOf(h.label).replace(/(, part |, with |, \d+ km | (at|near|between|below|above) ).*$/, "")) === q;
  const { exact, begin } = smallItems(names, query, country);
  const fresh = (list: GsItem[]) => list.filter((s) => !hits.some((h) => h.act.id === s.act.id && called(h)));
  const last = hits.map(called).lastIndexOf(true) + 1, few = fresh(exact).slice(0, last ? 2 : 4); // the basins keep their order
  const at = Math.min(last, Math.max(1, limit - few.length));
  return [...hits.slice(0, at), ...few, ...hits.slice(at), ...fresh(begin).slice(0, 3)].slice(0, limit);
}

/** Does a made name name a river (or a lake), rather than a coast or a place? */
export const namesRiver = (b: { how?: string }) => b.how !== "c" && b.how !== "d";

/** "Part of" a larger basin, also when that one is described rather than named after a river. */
export function partOf(b: { name: string; how?: string }): string {
  if (namesRiver(b)) return `Part of ${b.name}`;
  const said = b.name.replace(/^Coast /, "the coast ").replace(/^Tributary /, "a tributary ").replace(/^River /, "a river basin ").replace(/^Basin /, "a basin ");
  return `Part of ${said}`;
}

/** The build's stand-in for a missing name ("HydroBASINS 742679", "Basin 7060…"), or nothing at all. */
export function isCodeName(name: unknown): boolean {
  const n = String(name ?? "").trim();
  return !n || /^(HydroBASINS|Basin)\s+\S+$/.test(n);
}

/** "Upper Coosa" -> "Coosa". */
export const stemOf = (name: string) => name.replace(/^(Upper|Middle|Lower|Outlet|Headwaters)\s+/, "");

/** A name from the basin's HUC-8s (huc8.ts hucEntries, largest share first): the one that holds 60% of it; else the
 *  river two or more of them share ("Upper Coosa" and "Lower Coosa": Coosa); else the two largest. "" when less than
 *  half of the basin lies in named HUC-8s (shared with Canada or Mexico, or no files). */
export function hucBasinName(entries: { name: string; pct: number }[]): string {
  const rows = (entries || []).filter((e) => e.name && e.pct > 0);
  if (!rows.length || rows.reduce((sum, e) => sum + e.pct, 0) < 50) return "";
  if (rows[0].pct >= 60 || rows.length === 1) return rows[0].name;
  const stem = stemOf(rows[0].name);
  const same = rows.filter((e) => stemOf(e.name) === stem);
  if (same.length > 1 && same.reduce((sum, e) => sum + e.pct, 0) >= 60) return stem;
  return rows[1].name === rows[0].name ? rows[0].name : `${rows[0].name} and ${rows[1].name}`;
}

/** USGS names of shores in plain words. In August 2026 the United States renamed Lake Ontario "Lake America"; the lake is
 *  shared, and in Canada it is Lake Ontario. Basins in Canada carry that name, those that touch the US both. */
export function hucWords(name: string, states: string): string {
  const both = /[A-Z]{2}/.test(states.replace(/\b(CN|MX)\b/g, ""));
  return name.replace(/\bLake America\b/, both ? "Lake Ontario (Lake America)" : "Lake Ontario").replace(/^(.+)-Frontal (Lake .+)$/, "$1 and shore of $2");
}

/** Adds one level's names from the HUC-8 cross-reference (`entriesOf` = hucEntries for one basin). */
export function addHucNames(names: BasinNames, level: string, ids: string[], entriesOf: (id: string) => { name: string; pct: number; states: string }[]): void {
  for (const id of ids) {
    const entries = entriesOf(id).map((e) => ({ ...e, name: hucWords(e.name, String(e.states || "")) }));
    const name = hucBasinName(entries);
    if (!name) continue;
    const states = [...new Set(entries.map((e) => areaWords(String(e.states || ""))).join(" and ").split(/, | and /).filter(Boolean))].sort((a, b) => Number(a.length > 2) - Number(b.length > 2)).join(", "); // the states, then Canada or Mexico
    names.huc.set(id, { name, states, level });
  }
}

/** A basin's name and its second line. In order: its hand-checked river name; its HUC-8 name (US; for a basin finer
 *  than level 6, "Part of" it); its made name; for a finer basin, "Part of" the level 6 basin around it. null when there is none. */
export function nameOfBasin(names: BasinNames | null, props: any): ShownName | null {
  if (!names || !props) return null;
  const id = String(props.hybas_id ?? "");
  const own = names.byId.get(id);
  if (own) return { name: own.name, context: own.context, source: "river" };
  const pfaf = String(props.pfaf_id ?? "");
  const huc = names.huc.get(id);
  const made = names.world.get(id);
  let parent: BasinName | undefined;
  for (let n = pfaf.length - 1; n >= 6 && !parent; n--) parent = names.byPfaf.get(pfaf.slice(0, n)) || names.worldByPfaf.get(pfaf.slice(0, n));
  if (huc && !(made && made.how === "h" && made.level === "03")) { // the large basins are named by hand
    if (Number(huc.level) <= 6) return { name: huc.name, context: [made && namesRiver(made) && fold(stemOf(made.name)) !== fold(huc.name) ? made.name : "", made ? made.context : "", huc.states].filter(Boolean).join(" · "), source: "huc" };
    const within = parent && namesRiver(parent) && stemOf(parent.name) !== huc.name;
    return { name: `Part of ${huc.name}`, context: within ? `Within ${parent!.name}` : huc.states, source: "huc" };
  }
  if (made) return { name: made.name, context: made.context, source: made.how === "d" ? "place" : made.how === "h" ? "river" : "matched" };
  if (!parent) return null;
  return { name: partOf(parent), context: parent.context, source: !parent.how || parent.how === "h" ? "river" : parent.how === "d" ? "place" : "matched" };
}

/** The basin's properties with its name filled in. A name the data itself holds is kept. */
export function withBasinName<T>(names: BasinNames | null, props: T): T {
  const p: any = props;
  if (!p || !isCodeName(p.basin_name)) return props;
  const n = nameOfBasin(names, p);
  return n ? { ...p, basin_name: n.name, basin_context: n.context, basin_name_source: n.source, basin_former: formerNames(names, String(p.pfaf_id ?? ""), n.name).map((f) => f.said).join(" ") } : props;
}

/** Fills names into a species-basin list ({HYBAS_ID: [name, country]}), in place. */
export function nameBasinInfo(names: BasinNames | null, info: any): void {
  if (!names || !info) return;
  for (const [id, row] of Object.entries(info) as [string, any][]) {
    const made = names.world.get(id);
    const n = names.byId.get(id) || (made && made.how === "h" && made.level === "03" ? made : names.huc.get(id) || made);
    if (n && Array.isArray(row) && isCodeName(row[0])) row[0] = n.name;
  }
}

/** Great rivers by their names in other languages, for search: what people type -> the name used here. */
const ALSO_CALLED: Record<string, string> = {
  biwa: "yodo and ozo", "lake biwa": "yodo and ozo", "琵琶湖": "yodo and ozo", "淀川": "yodo",
  cologne: "köln", themse: "thames", tamise: "thames", tamigi: "thames", theems: "thames", "cooper creek": "cooper", "coopers creek": "cooper", "lake chad": "chari", "lac tchad": "chari",
  donau: "danube", duna: "danube", dunaj: "danube", dunav: "danube", dunarea: "danube", danubio: "danube", "дунай": "danube", "дунав": "danube",
  rhein: "rhine", rhin: "rhine", rijn: "rhine", reno: "rhine", labe: "elbe", laba: "elbe", weichsel: "vistula", wisla: "vistula", odra: "oder", moldau: "vltava", maas: "meuse", schelde: "scheldt", escaut: "scheldt",
  tajo: "tagus", tejo: "tagus", mosel: "moselle", duero: "douro", douro: "duero", theiss: "tisza", tisa: "tisza", dnepr: "dnieper", dnipro: "dnieper", "днепр": "dnieper", "дніпро": "dnieper", dnestr: "dniester", dnister: "dniester",
  wolga: "volga", "волга": "volga", "дон": "don", "обь": "ob", "енисей": "yenisei", yenisey: "yenisei", jenissei: "yenisei", "лена": "lena", "амур": "amur", heilong: "amur",
  nil: "nile", "el nil": "nile", "النيل": "nile", sambesi: "zambezi", zambeze: "zambezi", kongo: "congo", zaire: "congo", oranje: "orange",
  amazonas: "amazon", amazone: "amazon", solimoes: "amazon", marañon: "marañón", orenoque: "orinoco", "rio bravo": "rio grande", "saint laurent": "saint lawrence", "st lawrence": "saint lawrence", "st. lawrence": "saint lawrence",
  ganga: "ganges", irawadi: "irrawaddy", ayeyarwady: "irrawaddy", ayeyarwaddy: "irrawaddy", thanlwin: "salween", "nu jiang": "salween", "lancang jiang": "mekong", lancang: "mekong", "mae khong": "mekong",
  "chang jiang": "yangtze", changjiang: "yangtze", "长江": "yangtze", "長江": "yangtze", jangtse: "yangtze", yangtse: "yangtze", "huang he": "yellow", "黄河": "yellow", "zhu jiang": "pearl", firat: "euphrates", eufrat: "euphrates", euphrat: "euphrates", furat: "euphrates", dicle: "tigris", dijlah: "tigris",
};

/** Of several rivers of one name, the one most people mean, where it is not the one with most land upstream. */
const FIRST_MEANT = new Set(["2060049660"]); // the Severn of Wales and England, before the one in Ontario

function calledRiver(typed: string): { plain: string; called: string | undefined } {
  const plain = typed.toLowerCase().normalize("NFC").replace(/^(river|rio|río|fluss|fleuve) (?=\S)/, "").replace(/ (river|basin|watershed)$/, "");
  return { plain, called: ALSO_CALLED[plain] || ALSO_CALLED[plain.normalize("NFD").replace(/[\u0300-\u036f]/g, "")] || ALSO_CALLED[typed.toLowerCase()] };
}

/** The river names a line may stand for, folded: "Rio Grande" as typed, "Tennessee" for "Tennessee River", "danube" for "Donau". */
export function riverWords(query: string): string[] {
  const typed = String(query || "").trim();
  const { plain, called } = calledRiver(typed);
  return [...new Set([typed, plain, called || ""].map(fold).filter(Boolean))];
}

/** Named basins of the map's main level matching the query, by name (best), other names, then the river they drain to.
 *  Of equal matches, rivers come before coasts and places, and the basin with most land upstream first. `country` turns
 *  a code into a name. */
export function basinItems(names: BasinNames | null, query: string, level: string, limit: number, country: (cc: string) => string = (cc) => cc): GsItem[] {
  const typed = String(query || "").trim();
  if (!names || typed.length < 2) return [];
  const { plain, called } = calledRiver(typed);
  if (called && called !== plain) {
    const theirs = namedBasins(names, called, level, limit, country);
    return [...theirs, ...(typed.length < 3 ? [] : namedBasins(names, typed, level, limit, country)).filter((h) => !theirs.some((t) => t.act.id === h.act.id))].slice(0, limit);
  }
  const hits = asSpelt(namedBasins(names, typed, level, limit, country), typed);
  return level === "06" ? withSmall(names, hits, typed, limit, country) : hits;
}

/** 2026-12-31: "Paraná" typed with its accent: the reaches of the Paraná before those of the Paranã, another river, which stay in the list. */
export function asSpelt<T extends { label: string }>(hits: T[], typed: string): T[] {
  const want = typed.normalize("NFC").toLowerCase();
  if (!/[^\x00-\x7f]/.test(want)) return hits;
  const same = (h: T) => h.label.normalize("NFC").toLowerCase().includes(want);
  return [...hits.filter(same), ...hits.filter((h) => !same(h))];
}

/** The countries and US states of a basin: its own country by the names file, and the states of its US watersheds. */
function whereOf(names: BasinNames, id: string, cc = ""): string[] {
  const said = String(names.huc.get(id)?.states || "").split(", ").filter(Boolean);
  return [...new Set([cc || names.world.get(id)?.cc || "", ...said.map((s) => (s === "Canada" ? "CA" : s === "Mexico" ? "MX" : `US-${s}`)), ...(said.some((s) => s.length === 2) ? ["US"] : [])].filter(Boolean))];
}

function namedBasins(names: BasinNames, query: string, level: string, limit: number, country: (cc: string) => string): GsItem[] {
  if (query.length < 3 && !/^(ob|po)$/i.test(query)) return []; // two letters: only the two rivers known by them
  const scored: [number, number, BasinName][] = [];
  const short = query.length < 3;
  const score = (b: BasinName) => short ? 0 : Math.max(matchLevel(b.name, query) * 3, ...b.aliases.map((a) => matchLevel(a, query) * 3 - 2),
    matchLevel(b.context, query) >= 2 ? 1 : 0);
  // "danube river" finds "Danube at Vienna"
  const bare = (v: string) => fold(v).replace(/^(lower|middle|upper) /, "").replace(/^(river|rio) (?=\S)/, "");
  const q = bare(query).replace(/ (river|basin|watershed)$/, "");
  const full = fold(query);
  const starts = (b: BasinName) => {
    if (!q || !fold(b.name).includes(q) || / basin (near|at) /.test(b.name) || bare(b.name).split(" ").slice(0, q.split(" ").length).join(" ") !== q) return 0;
    return `${fold(b.name).replace(/^(lower|middle|upper) /, "")} `.startsWith(`${full} `) ? 9.3 : 9; // "rio grande" is not "Grande Rivière"
  };
  for (const b of names.byId.values()) {
    if (b.level !== level || b.name.startsWith("Tributary of ")) continue; // dozens share that name
    const s = Math.max(score(b), starts(b));
    if (s > 0) scored.push([s + 0.5, names.world.get(b.id)?.rank ?? 0, { ...b, cc: names.world.get(b.id)?.cc }]);
  }
  for (const [id, h] of names.huc) { // US basins named from their HUC-8s; the river's own name finds them too
    if (h.level !== level || names.byId.has(id)) continue;
    const made = names.world.get(id);
    const river = made && namesRiver(made) ? made : null;
    const row: BasinName = { id, pfaf: "", level, name: h.name, context: h.states, aliases: river ? [river.name, ...river.aliases] : [] };
    const s = Math.max(score(row) - (matchLevel(h.name, query) ? 1 : 0), river ? starts(river) : 0);
    if (s > 0) scored.push([s, made?.rank ?? 0, { ...row, context: [river ? river.name : "", h.states].filter(Boolean).join(" · ") }]);
  }
  for (const [id, b] of names.world) {
    if (b.level !== level || names.byId.has(id) || names.huc.has(id)) continue;
    const s = Math.max(score(b), b.how === "d" ? 0 : starts(b)) - (b.how === "d" ? 1.5 : b.how === "c" ? 0.5 : 0);
    if (s > 0) scored.push([s, b.rank ?? 0, b]);
  }
  scored.sort((a, b) => b[0] - a[0] || Number(FIRST_MEANT.has(b[2].id)) - Number(FIRST_MEANT.has(a[2].id)) || a[1] - b[1] || a[2].name.localeCompare(b[2].name));
  // a long river is many basins: three of one river, then other rivers of that name, the rest of the first, then
  // whatever else matched (its tributaries)
  const river = (b: BasinName) => `${fold(stemOf(b.name).replace(/(, part |, \d+ km | (at|near|between|below|above) ).*$/, ""))} ${(b.pfaf || names.world.get(b.id)?.pfaf || "").slice(0, 3)}`;
  const seen = new Map<string, number>();
  const heads: BasinName[] = [], first: BasinName[] = [], more: BasinName[] = [], other: BasinName[] = [];
  for (const [s, , b] of scored) {
    if (s < 7) { other.push(b); continue; }
    const n = (seen.get(river(b)) || 0) + 1;
    seen.set(river(b), n);
    // each river called just that comes once before any comes twice: the Severn of Wales beside that of Ontario
    if (n === 1 && river(b).replace(/ \S*$/, "") === q) heads.push(b);
    else (n <= 3 ? first : more).push(b);
  }
  return [...heads, ...first, ...more, ...other].slice(0, limit).map((b) => ({ group: "basins" as const, label: b.name, detail: [fold(b.name).includes(full) ? "" : b.aliases.find((x) => fold(x) === full) || "", b.context, b.cc ? country(b.cc) : ""].filter(Boolean).join(" · "), // 2026-12-31: "Pantanal" leads to the Paraguay: say why
    act: { type: "basin", id: b.id, level: b.level, name: b.name }, at: whereOf(names, b.id, b.cc) }));
}

/** The countries of a basin's records in a few words, for its second line. */
export function basinPlaces(places: string[]): string {
  return places.length > 3 ? `${places.slice(0, 2).join(", ")} and ${places.length - 2} more` : places.join(", ");
}

/** One letter wrong, missing, extra or swapped, or two in a long word: is `a` near `b`? */
function near(a: string, b: string, most: number): boolean {
  if (Math.abs(a.length - b.length) > most) return false;
  let before: number[] = [], row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], before[j - 2] + 1);
    }
    if (Math.min(...next) > most) return false;
    before = row; row = next;
  }
  return row[b.length] <= most;
}

/** Names of rivers spelt nearly like `query`, those with most land upstream first; for when nothing else matched. */
export function nearNames(names: BasinNames | null, query: string, limit = 3): string[] {
  const q = fold(query).replace(/^(river|rio) (?=\S)/, "").replace(/ (river|basin|watershed)$/, "");
  if (!names || q.length < 4) return [];
  const best = new Map<string, number>();
  const look = (name: string, rank: number) => {
    const plain = stemOf(name).replace(/^(Lower|Middle|Upper) /, "").replace(/(, part |, \d+ km | (at|near|between|below|above|and) |, with ).*$/, "");
    const f = fold(plain);
    if (f !== q && f.length >= 4 && near(q, f, q.length >= 8 ? 2 : 1)) best.set(plain, Math.min(best.get(plain) ?? Infinity, rank));
  };
  for (const b of names.world.values()) if (namesRiver(b) && b.level === "06") look(b.name, b.rank ?? 0);
  const other = (n: string) => Number(fold(n)[0] !== q[0]); // the first letter is seldom the wrong one: "Tames" is the Thames
  return [...best].sort((a, b) => other(a[0]) - other(b[0]) || a[1] - b[1]).slice(0, limit).map(([n]) => n);
}
