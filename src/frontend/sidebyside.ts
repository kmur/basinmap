// 2026-12-26: two or three species side by side (/compare): what their river basins share, how far their climates and land
// overlap, how good their records are, and the package of tables with settings, methods and sources. Pure; tested in
// tests/sidebyside.test.mts. comparepage.ts reads the data (speciesdata.ts, GBIF) and draws.
import { fmt, type ProfileRow } from "./profile.ts";
import { PROFILE_SETS, type BasinUse, type ProfileSet } from "./profilesets.ts";

type Esc = (s: any) => string;
const num = (n: number) => Number(n || 0).toLocaleString("en-US");
const many = (n: number, one: string, more = `${one}s`) => `${num(n)} ${n === 1 ? one : more}`;
/** " °C", "%", "": what follows a number. The footprint's "index" is no unit to read out. */
const unitOf = (u: string) => (u === "%" || u === "°" ? u : !u || u === "index" ? "" : ` ${u}`);
const pc = (n: number, of: number) => { const p = of > 0 ? (n / of) * 100 : 0; return p > 0 && p < 1 ? "<1%" : p > 99 && p < 100 ? ">99%" : `${Math.round(p)}%`; };

/** Told apart by readers with any colour vision (all pairs checked); more than three could not be, on a map. */
export const SIDE_COLORS = ["#2a78d6", "#eb6834", "#4a3aa7"];
export const SHARED_COLOR = "#1f2937";
export const MOST = 3;

// --- the address ------------------------------------------------------------------------------------------

export interface Ref { dataset: string; key: string }
/** "characiformes:4CPDX,cichlidae:FN9R". A key alone has no map ("") until speciesdata.ts mapOfKey has looked it up. */
export function parseRefs(text: string, most = MOST): Ref[] {
  const out: Ref[] = [];
  for (const part of String(text || "").split(",")) {
    const m = /^(?:([a-z0-9-]{1,60}):)?([A-Za-z0-9]{1,20})$/.exec(part.trim());
    if (m && !out.some((r) => r.key === m[2])) out.push({ dataset: m[1] || "", key: m[2] });
  }
  return out.slice(0, most);
}
export function pageOf(refs: Ref[], set: ProfileSet | "" = ""): string {
  const list = refs.map((r) => (!r.dataset || r.dataset === "default" ? r.key : `${r.dataset}:${r.key}`)).join(",");
  return `/compare${list ? `?species=${list}${set ? `&basins=${set}` : ""}` : ""}`;
}

/** One choice of basins for all: the widest that any of them needs. */
export function commonSet(sets: ProfileSet[]): ProfileSet {
  return sets.includes("all") ? "all" : sets.includes("checked") ? "checked" : "native";
}

// --- shared basins ----------------------------------------------------------------------------------------

export interface Overlap { a: number; b: number; both: string[]; onlyA: string[]; onlyB: string[]; jaccard: number | null; sorensen: number | null; simpson: number | null }
/** Of two species' lists of basins: the scores that similarity.ts gives for two basins' lists of species. */
export function overlapOf(a: string[], b: string[]): Overlap {
  const inA = new Set(a), inB = new Set(b);
  const both = a.filter((x) => inB.has(x)), onlyA = a.filter((x) => !inB.has(x)), onlyB = b.filter((x) => !inA.has(x));
  const n = both.length, x = onlyA.length, y = onlyB.length, some = a.length && b.length;
  return { a: a.length, b: b.length, both, onlyA, onlyB, jaccard: some ? n / (n + x + y) : null, sorensen: some ? (2 * n) / (2 * n + x + y) : null, simpson: some ? n / (n + Math.min(x, y)) : null };
}

/** `studied`: basin -> 1 too few records to tell, 2 little, 3 fairly well, 4 well studied, over all fishes. */
export function overlapText(o: Overlap, nameA: string, nameB: string, studied: (id: string) => number): string {
  if (!o.a || !o.b) return `${o.a ? nameB : nameA} has no basin in this choice, so the two cannot be scored.`;
  const lead = !o.both.length ? `No river basin has records of both ${nameA} and ${nameB}.`
    : `${many(o.both.length, "river basin")} ${o.both.length === 1 ? "has" : "have"} records of both. That is ${pc(o.both.length, o.a)} of all basins with ${nameA} and ${pc(o.both.length, o.b)} of those with ${nameB}.`;
  if (!o.onlyA.length && !o.onlyB.length) return `${lead} They are recorded in the same basins.`;
  // the other can have been missed only in a part of the world where it is known (the first digit of a basin's ID)
  const parts = (list: string[]) => new Set(list.map((id) => id[0])), inA = parts([...o.both, ...o.onlyA]), inB = parts([...o.both, ...o.onlyB]);
  const single = [...o.onlyA.filter((id) => inB.has(id[0])), ...o.onlyB.filter((id) => inA.has(id[0]))];
  if (!single.length) return `${lead} They live in different parts of the world.`;
  const near = single.length < o.onlyA.length + o.onlyB.length ? " in the parts of the world where both are known" : "";
  const poor = single.filter((id) => studied(id) < 3).length;
  return `${lead} ${poor ? `Of the ${many(single.length, "basin")} with only one of them${near}, ${num(poor)} ${poor === 1 ? "is" : "are"} little studied for fishes, so the other may be there unseen.`
    : `${single.length === 1 ? "The basin" : `The ${num(single.length)} basins`} with only one of them${near} ${single.length === 1 ? "is" : "are"} fairly well studied for fishes, so the absence of the other means more there.`}`;
}

// --- climate and land -------------------------------------------------------------------------------------

/** How much of the narrower range (the middle 8 in 10 basins) lies in the other: 0 apart, 1 inside. */
export function rangeOverlap(a: ProfileRow, b: ProfileRow): number {
  const lo = Math.max(a.q[1], b.q[1]), hi = Math.min(a.q[5], b.q[5]);
  if (hi < lo) return 0;
  const narrow = Math.min(a.q[5] - a.q[1], b.q[5] - b.q[1]);
  return narrow > 0 ? Math.min(1, (hi - lo) / narrow) : 1;
}

/** The measures that a reader asks for first; the rest follow behind a fold. */
export const FIRST_ROWS = ["air_temp_c", "precip_mm", "elevation_m", "slope_deg", "forest_pc", "inundation_pc", "wetland_pc", "human_footprint"];
const WORDS: Record<string, [string, string]> = { air_temp_c: ["warmer", "cooler"], precip_mm: ["wetter", "drier"], elevation_m: ["higher", "lower"], slope_deg: ["steeper", "flatter"], forest_pc: ["more wooded", "less wooded"],
  inundation_pc: ["more often flooded", "less often flooded"], wetland_pc: ["richer in wetland", "poorer in wetland"], human_footprint: ["more altered by people", "less altered by people"] };

/** The clear differences between two species' basins, in words; "" when there are none. Few basins say little. */
export function differText(a: ProfileRow[], b: ProfileRow[], nameA: string, nameB: string, nA: number, nB: number): string {
  if (!nA || !nB) return "";
  const list: string[] = [];
  for (const k of FIRST_ROWS) {
    const x = a.find((r) => r.key === k), y = b.find((r) => r.key === k);
    // clear: the middle halves do not touch
    if (!x || !y || !(x.q[2] > y.q[4] || x.q[4] < y.q[2])) continue;
    list.push(`${WORDS[k][x.q[3] > y.q[3] ? 0 : 1]} (middle basin ${fmt(x.q[3])} against ${fmt(y.q[3])}${unitOf(x.unit)})`);
  }
  const few = Math.min(nA, nB) < 5 ? ` ${nA < nB ? nameA : nameB} has only ${many(Math.min(nA, nB), "basin")}, so this rests on little.` : "";
  if (!list.length) return "";
  const said = list.length > 1 ? `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}` : list[0];
  return `The basins of ${nameA} are ${said} than those of ${nameB}.${few}`;
}

/** One measure, every species on the same axis. */
export function stripHtml(rows: (ProfileRow | undefined)[], names: string[], colors: string[], esc: Esc): string {
  const have = rows.filter(Boolean) as ProfileRow[];
  if (!have.length) return "";
  const lo = Math.min(...have.map((r) => r.q[0])), hi = Math.max(...have.map((r) => r.q[6])), at = (v: number) => (hi > lo ? ((v - lo) / (hi - lo)) * 100 : 50).toFixed(2);
  const unit = unitOf(have[0].unit);
  const wide = (a: number, b: number) => `left:${at(a)}%;width:${Math.max(0.6, Number(at(b)) - Number(at(a))).toFixed(2)}%`;
  return `<div class="cp-strip"><h4>${esc(have[0].label)}</h4>${rows.map((r, i) => (!r ? `<div class="cp-line"><span class="cp-who">${esc(names[i])}</span><span class="cp-none">no values</span></div>`
    : `<div class="cp-line"><span class="cp-who">${esc(names[i])}</span><span class="cp-track" style="--c:${colors[i]}" title="${esc(`${names[i]}: lowest ${fmt(r.q[0])}, 8 in 10 basins ${fmt(r.q[1])} to ${fmt(r.q[5])}, middle half ${fmt(r.q[2])} to ${fmt(r.q[4])}, highest ${fmt(r.q[6])}${unit}`)}"><i class="cp-all" style="${wide(r.q[0], r.q[6])}"></i><i class="cp-most" style="${wide(r.q[1], r.q[5])}"></i><i class="cp-half" style="${wide(r.q[2], r.q[4])}"></i><i class="cp-mid" style="left:${at(r.q[3])}%"></i></span><span class="cp-val">${esc(fmt(r.q[3]) + unit)}</span></div>`)).join("")}
    <div class="cp-line cp-axis" aria-hidden="true"><span></span><span><span>${esc(fmt(lo) + unit)}</span><span>${esc(fmt(hi) + unit)}</span></span><span></span></div></div>`;
}

/** Twelve months, one line a species. `values[i]` null: that species has none. */
export function monthsSvg(values: (number[] | null)[], names: string[], colors: string[], title: string, unit: string, months: string[], esc: Esc, w = 440, h = 200): string {
  const all = values.flatMap((v) => v || []);
  if (!all.length) return "";
  const rain = unit === "mm", raw = Math.max(...all), low = rain ? 0 : Math.min(...all), span = Math.max(raw - low, 1);
  const step = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find((s) => span / s <= 5) || 2000;
  const lo = Math.floor(low / step) * step, hi = Math.max(lo + step, Math.ceil(raw / step) * step);
  const l = 38, r = 10, t = 10, b = 24, x = (i: number) => l + ((w - l - r) * i) / 11, y = (v: number) => t + (h - t - b) * (1 - (v - lo) / (hi - lo));
  let grid = "";
  for (let v = lo; v <= hi + 1e-9; v += step) grid += `<line x1="${l}" x2="${w - r}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="#e2e8f0" /><text x="${l - 6}" y="${(y(v) + 3.5).toFixed(1)}" text-anchor="end">${fmt(v)}</text>`;
  const lines = values.map((v, i) => (!v ? "" : `<polyline points="${v.map((q, m) => `${x(m).toFixed(1)},${y(q).toFixed(1)}`).join(" ")}" fill="none" stroke="${colors[i]}" stroke-width="2" stroke-linejoin="round" />${v.map((q, m) => `<circle cx="${x(m).toFixed(1)}" cy="${y(q).toFixed(1)}" r="3" fill="${colors[i]}" stroke="#fff" />`).join("")}`)).join("");
  // a wide strip for each month carries the values of all: easier to point at than a dot
  const hit = months.map((name, m) => `<rect x="${(x(m) - (w - l - r) / 22).toFixed(1)}" y="${t}" width="${((w - l - r) / 11).toFixed(1)}" height="${h - t - b}" fill="transparent"><title>${esc([name, ...values.map((v, i) => (v ? `${names[i]}: ${fmt(v[m])} ${unit}` : "")).filter(Boolean)].join("\n"))}</title></rect>`).join("");
  return `<figure class="cp-months"><figcaption>${esc(title)}</figcaption><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(`${title}, by month: ${values.map((v, i) => (v ? `${names[i]} from ${fmt(Math.min(...v))} to ${fmt(Math.max(...v))} ${unit}` : "")).filter(Boolean).join("; ")}`)}">${grid}${months.map((n, m) => `<text x="${x(m).toFixed(1)}" y="${h - 7}" text-anchor="middle">${esc(n.slice(0, 1))}</text>`).join("")}${lines}${hit}</svg></figure>`;
}

// --- the quality of the records ----------------------------------------------------------------------------

type Counts = { name: string; count: number }[];
export interface GbifFacts {
  total: number; located: number; wrongPlace: number; // GBIF's own check of the coordinates failed
  uncertainty: Counts; basis: Counts; years: Counts; issues: Counts; nameIssues: Counts; datasets: Counts; means: Counts; degree: Counts; names: Counts;
}
export interface Check { group: string; id: string; label: string; n: number; of: number; ofWhat: string; good: boolean; about: string }

const sum = (list: Counts, f: (name: string) => boolean = () => true) => list.filter((c) => f(c.name)).reduce((a, c) => a + c.count, 0);
const most = (list: Counts, names: string[]) => Math.max(0, ...list.filter((c) => names.includes(c.name)).map((c) => c.count));

/** "Cheirodon axelrodi Schultz, 1956" -> "Cheirodon axelrodi": genus and epithets without the author. */
export function plainName(s: string): string {
  const words = String(s || "").trim().split(/\s+/), out = [words[0]];
  for (const w of words.slice(1)) { if (/^[a-zà-ÿ-]{3,}$/.test(w) && !["and", "von", "van", "den", "der", "del", "bin", "non"].includes(w)) out.push(w); else if (!/^(\(.*\)|f\.|var\.|subsp\.|cf\.|aff\.|×|x)$/.test(w)) break; }
  return out.join(" ");
}
/** Names the records were published under that are not today's (a subspecies of today's name is not counted). */
export function otherNames(names: Counts, today: string): Counts {
  const by = new Map<string, number>();
  for (const c of names) {
    if (/^BOLD:/i.test(c.name)) continue;
    const n = plainName(c.name);
    if (n.split(" ").length > 1 && n !== today && !n.startsWith(`${today} `)) by.set(n, (by.get(n) || 0) + c.count);
  }
  return [...by].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
}

/** Each check as a number of records out of those it can be asked of. `good`: more is better. */
export function qualityChecks(g: GbifFacts, name: string, year: number): Check[] {
  const within = (m: number) => sum(g.uncertainty, (v) => Number(v) <= m), stated = sum(g.uncertainty);
  const dated = sum(g.years), all = "records", placed = "records with coordinates";
  const c = (group: string, id: string, label: string, n: number, of: number, ofWhat: string, good: boolean, about: string): Check => ({ group, id, label, n: Math.min(n, of), of, ofWhat, good, about });
  return [
    c("Where", "located", "Have coordinates", g.located, g.total, all, true, "The others name a place in words at best; no map can show them."),
    c("Where", "stated", "Say how exact the coordinates are", stated, g.located, placed, true, "Without it a dot may stand for a pool or for the middle of a province."),
    c("Where", "within1km", "Exact to 1 km or better", within(1000), g.located, placed, true, "Good enough to name the stream in most landscapes."),
    c("Where", "over10km", "Less exact than 10 km", stated - within(10000), g.located, placed, false, "May lie in the wrong river basin."),
    c("Where", "wrongplace", "Coordinates fail GBIF’s checks", g.wrongPlace, g.total, all, false, "At zero degrees, outside the country they name, or impossible. Our maps leave them out."),
    c("Evidence", "kept", "Rest on a specimen or a sample", sum(g.basis, (b) => b === "PRESERVED_SPECIMEN" || b === "MATERIAL_SAMPLE"), g.total, all, true, "Somebody can look at the animal, or its tissue, again and check its name."),
    c("Evidence", "seen", "Observations", sum(g.basis, (b) => /OBSERVATION/.test(b)), g.total, all, true, "Seen, photographed, counted or tracked. The name can be checked only where a picture was kept."),
    c("Evidence", "captive", "Stated as captive, managed or a living specimen", Math.max(sum(g.basis, (b) => b === "LIVING_SPECIMEN"), most(g.degree, ["captive", "managed", "cultivated"])), g.total, all, false, "Only what publishers wrote. Aquarium animals without that word are not counted."),
    c("Evidence", "introduced", "Stated as introduced", sum(g.means, (b) => /^(introduced|invasive|naturalised|introducedAssistedColonisation)$/i.test(b)), g.total, all, false, "Only what publishers wrote. Our own judgment of each basin stands above."),
    c("Name", "othername", "Published under another name", sum(otherNames(g.names, name)), g.total, all, false, "Older or different names that Catalogue of Life counts to this species. Right for a synonym, wrong if the name was split since."),
    c("Name", "dna", "Named by DNA barcode only", sum(g.names, (n) => /^BOLD:/i.test(n)), g.total, all, false, "A cluster of sequences (BOLD) that is taken to be this species."),
    c("Name", "namecheck", "Name matched with doubt", most(g.nameIssues, ["TAXON_MATCH_FUZZY", "TAXON_MATCH_HIGHERRANK", "TAXON_MATCH_NAME_AND_ID_AMBIGUOUS", "SCIENTIFIC_NAME_AND_ID_INCONSISTENT"]), g.total, all, false, "GBIF found the name misspelled, not to species, or at odds with its number."),
    c("When", "dated", "Have a year", dated, g.total, all, true, "Without a year a record cannot show a change."),
    c("When", "recent", `From the last 20 years`, sum(g.years, (y) => Number(y) > year - 20), g.total, all, true, "Older records may tell of a river as it no longer is."),
    c("When", "dateproblem", "Date fields broken or at odds", most(g.issues, ["RECORDED_DATE_INVALID", "RECORDED_DATE_MISMATCH", "RECORDED_DATE_UNLIKELY"]), g.total, all, false, "GBIF could not read the day, or the fields disagree. The year may still be right."),
    c("Who", "onesource", "Come from the largest single dataset", Math.max(0, ...g.datasets.map((d) => d.count)), g.total, all, false, "The more one source gives, the more its habits shape the picture."),
  ];
}
export const checkShare = (c: Check) => pc(c.n, c.of);

/** What to mind first with these records; at most three points. */
export function qualityText(checks: Check[], uses: BasinUse[]): string[] {
  const at = (id: string) => checks.find((c) => c.id === id)!, share = (id: string) => { const c = at(id); return c.of ? c.n / c.of : 0; };
  const out: [number, string][] = [];
  if (!at("located").of) return ["GBIF has no records of it."];
  if (at("located").of < 30) out.push([3, `Only ${many(at("located").of, "record")}: every statement rests on little.`]);
  if (share("located") < 0.6) out.push([2, `${pc(at("located").of - at("located").n, at("located").of)} of its records have no coordinates and are on no map.`]);
  if (at("stated").of && share("stated") < 0.5) out.push([1.5, `Of those with coordinates, ${pc(at("stated").of - at("stated").n, at("stated").of)} do not say how exact they are.`]);
  else if (share("over10km") > 0.2) out.push([1.6, `${checkShare(at("over10km"))} of the coordinates are less exact than 10 km.`]);
  const doubtful = uses.filter((b) => b.standing === "doubtful").length;
  if (doubtful && doubtful / uses.length > 0.05) out.push([1.8, `${num(doubtful)} of its ${many(uses.length, "basin")} ${doubtful === 1 ? "is" : "are"} doubtful.`]);
  if (share("kept") < 0.1) out.push([1.2, `Hardly any specimens (${checkShare(at("kept"))}): most names cannot be checked again.`]);
  if (share("dated") < 0.7) out.push([1.1, `${pc(at("dated").of - at("dated").n, at("dated").of)} have no year.`]);
  if (share("recent") < 0.1) out.push([1.3, `Only ${checkShare(at("recent"))} are from the last 20 years.`]);
  if (share("onesource") > 0.5) out.push([1, `${checkShare(at("onesource"))} come from a single dataset.`]);
  if (share("othername") > 0.1) out.push([1.4, `${checkShare(at("othername"))} were published under another name.`]);
  return out.length ? out.sort((a, b) => b[0] - a[0]).slice(0, 3).map(([, t]) => t) : ["No large gap: most records have exact places, dates and one accepted name."];
}

/** Basins whose climate lies far from the others of the same species: more than three times the middle half's width beyond
 *  it (Tukey's far outliers). A stray record, a cold mountain corner of a large basin, or a real edge of the range. */
export function climateOutliers(uses: BasinUse[], env: Map<string, any[]>, columns: string[]): { id: string; what: string; value: number }[] {
  const out: { id: string; what: string; value: number }[] = [];
  for (const [col, what, scale] of [["air_temp_c", "air temperature", 1], ["precip_mm", "rain a year", 1]] as [string, string, number][]) {
    const i = columns.indexOf(col), pairs = uses.map((b) => [b.id, env.get(b.id)?.[i]] as [string, any]).filter(([, v]) => i > 2 && typeof v === "number") as [string, number][];
    if (pairs.length < 8) continue;
    const s = pairs.map(([, v]) => v).sort((a, b) => a - b), q = (p: number) => { const k = (s.length - 1) * p, f = Math.floor(k); return s[f] + (s[Math.min(f + 1, s.length - 1)] - s[f]) * (k - f); };
    const lo = q(0.25), hi = q(0.75), far = 3 * (hi - lo);
    if (!(far > 0)) continue;
    for (const [id, v] of pairs) if (v < lo - far || v > hi + far) out.push({ id, what, value: v * scale });
  }
  return out;
}

// --- the package --------------------------------------------------------------------------------------------

const cell = (v: any) => { const t = String(v ?? ""); return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
export const csvOf = (rows: any[][]) => `${rows.map((r) => r.map(cell).join(",")).join("\r\n")}\r\n`;
const score = (v: number | null) => (v === null ? "" : v.toFixed(4));

export interface Side {
  name: string; common: string; key: string; dataset: string; mapTitle: string; family: string; iucn: string; version: string; made: string; doi: string; gbifCreated: string; taxonomy: string;
  uses: BasinUse[]; used: BasinUse[]; rows: ProfileRow[]; n: number; months: { t: number[]; p: number[] } | null; checks: Check[] | null; asked: string; notes: string[];
  basinName: (id: string) => string;
}
export interface Pack { sides: Side[]; set: ProfileSet; link: string; today: string; build: string; studied: (id: string) => number; citations: string; bibtex: string; ris: string }

export const METHODS = [
  "River basins: HydroBASINS v1c, level 6. A species is counted in a basin when GBIF has at least one record of it there with coordinates.",
  "Each basin is judged by published lists of native and introduced species, publishers' statements and distance from the other records. The labels are best estimates; no expert has reviewed them.",
  "Shared basins: with a = basins with both, b and c = basins with only one, Jaccard a/(a+b+c), Sorensen 2a/(2a+b+c), Simpson a/(a+min(b,c)).",
  "Climate and land: BasinATLAS v1.0 averages of whole basins, each basin counted once. Quantiles by linear interpolation. record_weighted_median counts each basin as often as it has records. Overlap: the part of the narrower range (10th to 90th percentile) that lies within the other.",
  "Climate is that of the air, averaged over 1950 to 2000 (WorldClim), not the water. Neither is a limit of what a species tolerates.",
  "Sampling of a basin: sample coverage of its records over all fish maps (Chao and Jost 2012, Ecology 93: 2533-2547): 1 too few records to tell, 2 little studied, 3 fairly well, 4 well studied; 0 not known. Absence of a record is not absence of the species.",
  "Record quality: counted by GBIF's occurrence search on the day named, all records of the species with or without coordinates, by its Catalogue of Life identifier. GBIF gives at most 1,000 different values of uncertainty and 600 of the other fields, so rare values may be missing.",
  "Climate far from the others: a basin more than three times the interquartile range beyond the quartiles of the species' used basins (Tukey's far outliers).",
];

const release = (s: Side) => `${s.mapTitle}, release ${s.version}`;

export function readmeText(p: Pack): string {
  const set = PROFILE_SETS.find((x) => x.id === p.set)!;
  return [`basinmap.org: ${p.sides.map((s) => s.name).join(" / ")}, side by side`, `Made ${p.today} at ${p.link}`, `Site build ${p.build}`, "",
    "SETTINGS", `Basins used: ${set.name}. ${set.about}`, "",
    "DATA", ...p.sides.flatMap((s) => [`${s.name} (Catalogue of Life ID ${s.key})`, `  Map: ${release(s)}, made ${s.made}`, ...(s.doi ? [`  Records: GBIF download https://doi.org/${s.doi}${s.gbifCreated ? ` of ${s.gbifCreated}` : ""}`] : []),
      ...(s.taxonomy ? [`  Names: ${s.taxonomy}`] : []), `  Basins used: ${s.used.length} of ${s.uses.length} with records`, `  Record quality asked of GBIF: ${s.checks ? s.asked : "not answered, so left out"}`]), "",
    "FILES", "species.csv      one row a species: range, records, versions", "basins.csv       every basin of every species, used or left out, with the reason", "overlap.csv      shared basins and scores, pair by pair",
    "environment.csv  climate and land: quantiles over the used basins", "monthly.csv      the middle basin's air temperature and rain, month by month", "quality.csv      checks of the records, as counts", "citations.txt, .bib, .ris  what to cite", "",
    "METHODS", ...METHODS.map((m) => `- ${m}`), "",
    "TO REPEAT IT", `Open the link above. The site shows its newest release; if a version differs from those listed here, the numbers may too. The GBIF downloads named above stay available under their DOIs.`, "",
    "TO CITE", p.citations, ""].join("\r\n");
}

/** The files of the package: name and text. */
export function packFiles(p: Pack): string[][] {
  const S = p.sides, lands = (s: Side) => new Set(s.used.map((b) => b.country).filter(Boolean)).size;
  const species = [["species", "common_name", "col_id", "family", "iucn", "map", "release", "gbif_download_doi", "basin_choice", "basins_used", "basins_with_records", "records_in_used_basins", "countries", "first_year"],
    ...S.map((s) => { const y = s.used.map((b) => b.first).filter(Boolean); return [s.name, s.common, s.key, s.family, s.iucn, s.mapTitle, s.version, s.doi, p.set, s.used.length, s.uses.length, s.used.reduce((a, b) => a + b.records, 0), lands(s), y.length ? Math.min(...y) : ""]; })];
  const basins = [["species", "hybas_id", "basin", "main_country", "records", "first_year", "used", "label", "why", "checked_against", "sampling_all_fishes"],
    ...S.flatMap((s) => { const used = new Set(s.used.map((b) => b.id)); return s.uses.map((b) => [s.name, b.id, s.basinName(b.id), b.country, b.records, b.first || "", used.has(b.id) ? "yes" : "no", b.label, b.why, b.checked, p.studied(b.id)]); })];
  const overlap: any[][] = [["species_a", "species_b", "basins_a", "basins_b", "both", "only_a", "only_b", "jaccard", "sorensen", "simpson", "one_only_little_studied", "shared_hybas_ids"]];
  const env: any[][] = [["species", "variable", "unit", "basins", "min", "p10", "p25", "median", "p75", "p90", "max", "record_weighted_median", ...S.map((s) => `overlap_with ${s.name}`)]];
  S.forEach((a, i) => S.slice(i + 1).forEach((b) => {
    const o = overlapOf(a.used.map((x) => x.id), b.used.map((x) => x.id));
    overlap.push([a.name, b.name, o.a, o.b, o.both.length, o.onlyA.length, o.onlyB.length, score(o.jaccard), score(o.sorensen), score(o.simpson), [...o.onlyA, ...o.onlyB].filter((id) => p.studied(id) < 3).length, o.both.join(" ")]);
  }));
  for (const s of S) for (const r of s.rows) env.push([s.name, r.label, r.unit, s.n, ...r.q, r.weighted, ...S.map((t) => { const x = t === s ? null : t.rows.find((y) => y.key === r.key); return x ? rangeOverlap(r, x).toFixed(2) : ""; })]);
  const monthly = [["species", "month", "air_temp_c", "rain_mm"], ...S.flatMap((s) => (s.months ? s.months.t.map((t, i) => [s.name, i + 1, t, s.months!.p[i]]) : []))];
  const quality = [["species", "group", "check", "records", "of", "of_what", "share", "more_is", "about", "asked"],
    ...S.flatMap((s) => (s.checks || []).map((c) => [s.name, c.group, c.label, c.n, c.of, c.ofWhat, c.of ? (c.n / c.of).toFixed(4) : "", c.good ? "better" : "a caution", c.about, s.asked]))];
  return [["README.txt", readmeText(p)], ["species.csv", csvOf(species)], ["basins.csv", csvOf(basins)], ["overlap.csv", csvOf(overlap)], ["environment.csv", csvOf(env)], ["monthly.csv", csvOf(monthly)], ["quality.csv", csvOf(quality)],
    ["citations.txt", `${p.citations}\n`], ["citations.bib", p.bibtex], ["citations.ris", p.ris]];
}
