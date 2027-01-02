// 2027-01-01: the page of a lake (/lake?id=bl-0002, /lake?name=Malawi): what it is, a map of its shores with the species of each
// stretch, every species recorded in it with the evidence, and apart from them those of the rivers around it only. One template for
// every lake: nothing here knows a lake by name. The sums are done by data-pipeline/lake_life.py (rules there and on the page).
// Strings in, HTML out; unit-tested in tests/lakepage.test.mts.
import { counted } from "./count.ts"; // 2027-01-02
import { isBlurred } from "./sensitive.ts";
import { NOT_FISH_GROUPS, NOT_FISH_MAPS, otherAnimal, othersCounted } from "./animals.ts";
import { kindHtml } from "./fishkinds.ts";
import { filterLife, groupChipsHtml, iucnHtml, noneLeft, standingBadgeHtml, standingChipsHtml, type LifeFilter } from "./lifeview.ts";
import { NATIVE_SHORT, THREATENED, counts, groupName, labelName, mergeLife, yearsText, type LifeSpecies, type MapList, type RiverLife } from "./riverlife.ts";
import { dataAt, lite, names, nativity } from "./pagedata.ts";
import { nameOfBasin } from "./basinnames.ts";
import { genusUrl } from "./genuslinks.ts";
import { readJson } from "./riverdata.ts";
import { decodeShape } from "./minimap.ts";
import { collection, craterBox, IN_COLOR, liveMap, mainMapUrl, OUT_COLOR, RIM_COLOR, SEASON_COLORS, speciesAt, type Flow, type LiveMap, type Seasons, type Topo } from "./lakemap.ts";
import { findLake, lakeUrl, pathOf, scaleKm, viewOf, wholeLake, type Dam, type Lake, type LakeCard, type LakeFact, type LakeList, type LakePages, type Sources, type View } from "./lakedata.ts";
import { connectionsHtml, type Ties } from "./connections.ts";
import { groupsOf, kindRows } from "./lakekinds.ts";
import { gbifBackboneUrl, gbifTaxonUrl, referencesHtml } from "./taxonlinks.ts";

export interface LakeSpecies { k: string; n: string; fam: string; iucn: string; map: string; z: number[]; f: number; l: number; est?: any; st?: string; sure?: number; said?: string; home?: string; /** the source, when it is not the lake's main list */ by?: string; ev?: string; only?: number; p?: number[] }
export interface Shoal { shape: string; min: number; max: number; around: number; n: number; km2: number; at?: number[] }
export type Span = "before" | "filling" | "after" | "undated";
/** A dammed lake: [records, species, trips] of each time, and every species with its records in them (in the order of Span). */
export interface History { periods: Record<Span, [number, number, number]>; species: [string, string, string, string, number, number, number, number][]; even?: [number, number, number] }
export interface LakeDoc {
  id: string; read: string; rules: Record<string, number>; box: number[]; outline: string; shore?: { lines: string[]; sp: number[][]; n: number[] }; basins: [number, string][]; catchment: [number, string][];
  zones: Record<string, number>; unnamed: Record<string, number>; givenBack: number; years: Record<string, number>; basis: Record<string, number>; countries: Record<string, number>; datasets: [string, string, number][]; sets: number;
  species: LakeSpecies[]; elsewhere: LakeSpecies[]; unseen: [string, string, number?][]; points: number[]; shoals?: { soundings: number; list: Shoal[] }; flow?: Flow; topo?: Topo; seasons?: Seasons;
  about: { lake: any; sources: Sources }; history?: History; beyond?: [string, number][]; ties?: Ties; added?: Record<string, Record<string, number>>;
}

const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as any)[c]);
const num = (n: number) => Number(n || 0).toLocaleString("en-US");
const many = (n: number, one: string, more = `${one}s`) => `${num(n)} ${n === 1 ? one : more}`;
const sum = (a: number[] = []) => a.reduce((x, y) => x + y, 0);

// --- species -------------------------------------------------------------------------------------------------------

export type Evidence = "published" | "recorded" | "possible" | "uncertain";
export const EVIDENCE: { id: Evidence; name: string; about: string }[] = [
  { id: "published", name: "On a published list", about: "A published list of this lake's species names it, and there are records here." },
  { id: "recorded", name: "Recorded, not on the list", about: "Records lie inside the lake's outline. The published list we use does not name it, or covers other animals." },
  { id: "possible", name: "Only beside the lake", about: "Recorded only beside the lake, within half a kilometer of the shore or by a label that names the lake. No list names it, so it may live in a stream there. Not counted." },
  { id: "uncertain", name: "Needs checking", about: "One or two records that a full list of this lake leaves out, or a fish known only from another lake. Often a wrong name or a wrong place. Not counted." },
];
export interface LakeRow { s: LifeSpecies; d: LakeSpecies; ev: Evidence; /** the lake has no list of its own */ bare?: boolean }
const evidenceOf = (id: Evidence, bare?: boolean) => bare && id === "recorded" ? { id, name: "Recorded", about: "Records lie inside the lake's outline. We have no published list of this lake's species to set beside them." } : EVIDENCE.find((e) => e.id === id)!;

/** The lake's species with the site's usual labels. The lake's own list speaks first for native, introduced and endemic. */
export function rowsOf(species: LakeSpecies[], basins: [number, string][], years: Record<string, number>, countries: Record<string, number>, liteDoc: any, published: any, listName = "", far = false, dammed = false, sources: Sources = {}, box: number[] = []): { life: RiverLife; rows: LakeRow[] } {
  const maps = new Map<string, LakeSpecies[]>(), own = new Map(species.map((s) => [s.k, s]));
  for (const s of species) { const m = maps.get(s.map); if (m) m.push(s); else maps.set(s.map, [s]); }
  const id = String(basins[0]?.[0] || ""), codes = basins.map((b) => b[1]);
  const lists: MapList[] = [...maps].map(([map, rows], i) => ({ id: map, title: map, entry: { basin: { hybas_id: id, pfaf_id: codes[0] || "", occurrence_count: sum(rows.map((r) => sum(r.z))) }, countries: i ? {} : countries, temporal_histogram: i ? {} : years,
    species: rows.map((r) => ({ scientificName: r.n, taxonKey: r.k, family: r.fam, iucnRedListCategory: r.iucn, count: sum(r.z), firstYear: r.f || null, lastYear: r.l || null, est: r.est })) } }));
  const life = mergeLife(lists, liteDoc, id, ((box[0] || 0) + (box[2] || 0)) / 2, ((box[1] || 0) + (box[3] || 0)) / 2, published, codes); // the place decides which renamed species are one (RENAMES)
  const rows = life.species.map((s): LakeRow => {
    const parts = [s.key, ...s.joined.map((j) => j.key)].map((k) => own.get(k)).filter(Boolean) as LakeSpecies[];
    let d = parts.length < 2 ? (parts[0] || own.get(s.key))! : { ...parts[0], z: parts[0].z.map((_, i) => sum(parts.map((p) => p.z[i]))), p: [...new Set(parts.flatMap((p) => p.p || []))], st: parts.find((p) => p.st)?.st };
    if (d.home && s.joined.length && s.name !== d.n) d = { ...d, home: undefined }; // said of the earlier name, which is another fish's now
    const said = (d.by && sources[d.by]?.s) || listName; // 2027-01-01: shrimps and crayfishes have a list of their own
    if (!far && d.st === "introduced") Object.assign(s, { standing: "introduced", why: `Introduced to this lake, says ${said}.`, checked: said });
    else if (!far && d.st === "native" && !d.sure && s.standing === "introduced") s.why = `${s.why} ${said} calls it native to this lake; we keep to the sources for the river basin.`;
    else if (!far && (d.st === "native" || d.st === "endemic")) Object.assign(s, { standing: "wild", why: d.st === "endemic" ? `Lives in this lake and nowhere else, says ${said}.` : dammed ? `Native to the rivers that were dammed, or to the sea they ran to, say ${said}.` : `Native to this lake, says ${said}.`, checked: said });
    else if (!far && d.home) Object.assign(s, { standing: "doubtful", why: `Known only from ${d.home}. A record here is most likely a mislabeled fish or a wrong name.`, checked: said });
    else if (!far && d.said) Object.assign(s, { standing: "doubtful", why: d.by ? `Lives in the rivers that drain to the lake, not in it, says ${said}.` : `${said} marks it as ${d.said} for this lake.`, checked: said });
    return { s, d, ev: !far && (d.home || d.said || s.standing === "doubtful") ? "uncertain" : ((d.ev || "recorded") as Evidence) };
  });
  return { life, rows };
}

/** 2027-01-02: of a species recorded only in the rivers around a lake, the lake's own list may say that it is native to the lake. That
 * settles what a national checklist left open: the sterlet of the Caspian, which Russia has brought to other waters. */
export function byLakeList(around: LakeRow[], unseen: LakeDoc["unseen"], listName: string): LakeRow[] {
  const native = new Set(unseen.filter((u) => u[1] === "native" || u[1] === "endemic").map((u) => u[0]));
  for (const { s } of around) if (s.standing === "maybe" && native.has(s.name)) Object.assign(s, { standing: "wild", why: `Native to the lake these rivers drain to, says ${listName}, though we have no record in the lake itself. A national checklist (GRIIS) has it as introduced somewhere in these countries, which can be other waters.`, checked: listName });
  return around;
}

/** Counted as living in the lake. */
export const inLake = (r: LakeRow) => (r.ev === "published" || r.ev === "recorded") && counts(r.s);
export const onlyHere = (r: LakeRow) => r.d.st === "endemic";

export function lakeCounts(rows: LakeRow[]): { here: number; endemic: number; introduced: number; possible: number; uncertain: number; maybe: number; animals: string } {
  const here = rows.filter(inLake), n = (g: string) => here.filter((r) => r.s.group === g).length;
  const fish = here.filter((r) => !NOT_FISH_GROUPS.has(r.s.group)).length;
  return { here: here.length, maybe: here.filter((r) => r.s.standing === "maybe").length, endemic: here.filter(onlyHere).length, introduced: here.filter((r) => r.s.standing === "introduced").length, possible: rows.filter((r) => r.ev === "possible" && counts(r.s)).length, uncertain: rows.filter((r) => r.ev === "uncertain").length,
    animals: [fish && many(fish, "fish", "fishes"), ...othersCounted(n)].filter(Boolean).join(", ") };
}

/** The numbers of a lake in the list of lakes. Good: a list meant to be full, and records for at least half of it. */
export function cardCounts(doc: LakeDoc, rows: LakeRow[]): LakeCard["counts"] {
  const c = lakeCounts(rows), listed = rows.filter((r) => inLake(r) && r.ev === "published" && !r.d.by).length; // those of the list that `unseen` belongs to
  return { species: c.here, endemic: c.endemic, more: doc.unseen.length, threatened: rows.filter((r) => inLake(r) && r.s.standing !== "introduced" && THREATENED.has(r.s.iucn)).length,
    data: doc.about.lake.listFull && listed >= doc.unseen.length ? "good" : c.here < 10 ? "few" : "partial" };
}

/** Where its records lie: "212 in the lake, 48 beside it". */
export function whereText(d: LakeSpecies): string {
  const [a = 0, b = 0, c = 0] = d.z;
  return [a ? `${num(a)} in the lake` : "", b ? `${num(b)} on the shore` : "", c ? `${num(c)} nearby, labeled with the lake's name` : ""].filter(Boolean).join(", ");
}

// --- the map -------------------------------------------------------------------------------------------------------

export const BINS: [number, string][] = [[1, "1 to 5"], [6, "6 to 20"], [21, "21 to 50"], [51, "over 50"]];
export const binOf = (n: number) => (n > 50 ? 4 : n > 20 ? 3 : n > 5 ? 2 : n > 0 ? 1 : 0);

/** Species on each stretch of shore: only those bound to the lake, or one. */
export function shoreCounts(doc: LakeDoc, one = -1, sure = true): number[] {
  return (doc.shore?.sp || []).map((list) => (one >= 0 ? Number(list.includes(one)) : list.filter((i) => { const o = doc.species[i]?.only || 0; return o === 2 || (!sure && o === 1); }).length));
}

const depth = (m: number) => Math.round(m);
export const shoalText = (s: Shoal) => `Shoal, ${depth(s.min) === depth(s.max) ? depth(s.min) : `${depth(s.min)} to ${depth(s.max)}`} m deep where the water around is about ${depth(s.around)} m${s.n ? ` (${many(s.n, "sounding")})` : ""}`;

const sideOf = (v: View) => (v.h > v.w * 1.3 ? 130 : 20); // room for the names of towns beside a narrow lake
/** Few dots are drawn larger. */
const dotSize = (doc: LakeDoc, one: number) => ((one >= 0 ? doc.species[one].p?.length || 0 : doc.points.length / 2) > 150 ? 5 : 8);

/** How the shoals were found. Without a number of soundings the source is a depth map drawn from them. */
export const shoalsSay = (d: { soundings: number; list: Shoal[] }) => `${many(d.list.length, "shoal")}: at least 3 km from ${d.soundings ? "any shore" : "shore and apart from its shallows"}, no deeper than 40 m, and at least 8 m shallower than the water 5 to 15 km around. ${d.soundings ? `Found in ${num(d.soundings)} measured depths, so shoals that no boat crossed are missing.` : "Found on a depth map drawn from soundings. Small or low reefs are missing."}`;

export interface MapState { mode: "shore" | "dots"; one: number; shoals: boolean }

export function mapSvg(l: Lake, doc: LakeDoc, st: MapState, v: View = viewOf(doc.topo ? craterBox(doc.topo) : doc.box)): string {
  const line = (i: number) => pathOf(decodeShape(doc.shore!.lines[i]), v, false);
  const shaded = st.mode === "shore" && Boolean(doc.shore), by = shaded ? shoreCounts(doc, st.one) : [], sp = doc.species[st.one];
  const bound = sp ? sp.only || 0 : 2; // a species that also lives in rivers is never shaded
  const shore = shaded && bound ? by.map((n, i) => (n ? `<path class="lk-bin${st.one >= 0 ? (bound === 2 ? 3 : " lk-pale") : binOf(n)}" data-stretch="${i}" d="${line(i)}"><title>${esc(st.one >= 0 ? `${sp.n}: recorded on this stretch` : `${many(n, "species", "species")} that live only in this lake`)}</title></path>` : "")).join("") : "";
  // dots: one species, or every place with a record
  const spots = st.one >= 0 ? sp.p || [] : st.mode === "dots" ? doc.points.filter((_, i) => i % 2 === 0).map((_, i) => i) : [];
  const dots = spots.map((i) => `<circle class="lk-dot" cx="${v.x(doc.points[2 * i]).toFixed(1)}" cy="${v.y(doc.points[2 * i + 1]).toFixed(1)}" r="${dotSize(doc, st.one)}"/>`).join("");
  const dam = l.dam ? `<g class="lk-town lk-dam"><path d="M${v.x(l.dam.at[0]).toFixed(1)} ${v.y(l.dam.at[1]).toFixed(1)}m-11 9h22l-11-19z"/><text x="${(v.x(l.dam.at[0]) + 16).toFixed(1)}" y="${(v.y(l.dam.at[1]) + 7).toFixed(1)}">${esc(l.dam.name)}</text></g>` : "";
  const shoals = st.shoals && doc.shoals ? doc.shoals.list.map((s, i) => `<path class="lk-shoal" data-shoal="${i}" d="${pathOf(decodeShape(s.shape), v)}"><title>${esc(shoalText(s))}</title></path>`).join("") : "";
  // a small shoal gets a ring around it, over the dots, or nobody finds it
  const rings = st.shoals && doc.shoals ? doc.shoals.list.map((s, i) => (Math.sqrt(s.km2) / v.kmPerUnit < 16 && s.at ? `<circle class="lk-ring" data-shoal="${i}" cx="${v.x(s.at[0]).toFixed(1)}" cy="${v.y(s.at[1]).toFixed(1)}" r="18"><title>${esc(shoalText(s))}</title></circle>` : "")).join("") : "";
  const km = scaleKm(v), long = km / v.kmPerUnit;
  const towns = (l.towns || []).map(([n, lon, lat]) => { const x = v.x(lon), y = v.y(lat), left = x > v.w * 0.6; return x < -20 || y < -20 || x > v.w + 20 || y > v.h + 20 ? "" : `<g class="lk-town"><rect x="${(x - 4).toFixed(1)}" y="${(y - 4).toFixed(1)}" width="8" height="8"/><text x="${(x + (left ? -10 : 10)).toFixed(1)}" y="${(y + 7).toFixed(1)}"${left ? ` text-anchor="end"` : ""}>${esc(n)}</text></g>`; }).join("");
  const side = sideOf(v);
  return `<svg id="lk-svg" viewBox="${-side} 0 ${v.w + 2 * side} ${v.h + 46}" role="img" aria-label="${esc(`Map of ${l.name}. ${mapSays(doc, st)}`)}">
    <defs><pattern id="lk-hatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V9" stroke="#8a5a00" stroke-width="3.4"/></pattern></defs>
    ${doc.topo ? topoSvg(doc.topo, v) : ""}<path class="lk-water${doc.seasons ? " lk-maybe" : ""}" fill-rule="evenodd" d="${pathOf(decodeShape(doc.outline), v)}"/>${doc.seasons ? [...doc.seasons.months].reverse().map(([m, , t]) => `<path class="lk-season" data-m="${m}" fill-rule="evenodd" fill="${[...SEASON_COLORS].reverse().find(([k]) => k <= m)![1]}" d="${pathOf(decodeShape(t), v)}"/>`).join("") : ""}${shoals}${shore}<g>${dots}</g>${rings}${towns}${dam}
    <g class="lk-scale"><path d="M${(v.w - long - 10).toFixed(1)} ${v.h + 18}v8h${long.toFixed(1)}v-8"/><text x="${(v.w - 10 - long / 2).toFixed(1)}" y="${v.h + 12}" text-anchor="middle">${km} km</text></g></svg>`;
}

const topoSvg = (t: Topo, v: View) => `<path class="lk-crater" d="${pathOf(decodeShape(t.rim), v)}"/>${t.lines.map(([h, text]) => `<path class="lk-contour${h % (5 * t.step) ? "" : " lk-big"}" d="${pathOf(decodeShape(text), v, false)}"/>`).join("")}`;

/** 2027-01-01: map stories told at a lake: id and headline (storydata.ts; kept apart so that the page stays small). */
export const LAKE_STORIES: Record<string, [string, string][]> = {
  "bl-0001": [["club-riftlakes", "Three lakes, three cichlid flocks"]], "bl-0002": [["club-riftlakes", "Three lakes, three cichlid flocks"]],
  "bl-0003": [["club-riftlakes", "Three lakes, three cichlid flocks"]],
  "bl-0004": [["ich-cameroon", "Twenty-six cichlids in three small lakes"]], "bl-0005": [["ich-cameroon", "Twenty-six cichlids in three small lakes"]],
  "bl-0015": [["ich-cameroon", "Twenty-six cichlids in three small lakes"]],
  "bl-0030": [["ich-crater", "Species made in a crater"]], "bl-0031": [["ich-crater", "Species made in a crater"]],
  "bl-0032": [["hist-gatun", "The fish in the locks"]],
};

/** The crater cut from west to east: how the lake sits in it, and that the land outside falls away. */
export function cutSvg(l: Lake, t: Topo): string {
  const { z, km, lake, rim } = t.cut, W = 1000, top = 46, base = Math.floor(Math.min(...z) / t.step) * t.step, peak = Math.max(...z), perM = (W - 106) / ((z.length - 1) * km * 1000), H = top + Math.round(Math.max(110, Math.min(260, (peak - base) * perM * 8))), x = (i: number) => 96 + (i * (W - 106)) / (z.length - 1), y = (h: number) => top + ((peak - h) * (H - top)) / (peak - base);
  const ground = z.map((h, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(h).toFixed(1)}`).join(""), steeper = Math.round(((H - top) / (peak - base)) / perM);
  const ticks = [base, t.level, Math.round(peak)].filter((h, i, all) => !i || Math.abs(y(h) - y(all[i - 1])) > 24);
  const mark = (i: number, left: boolean) => `<path class="lk-rimline" d="M${x(i).toFixed(1)} ${(y(z[i]) - 4).toFixed(1)}V30"/><text x="${(x(i) + (left ? -6 : 6)).toFixed(1)}" y="24" text-anchor="${left ? "end" : "start"}">${left ? "drains away ←" : "→ drains away"}</text>`;
  const wide = (z.length - 1) * km, step = wide > 30 ? 10 : wide > 6 ? 2 : 1;
  return `<figure class="lk-cut"><svg viewBox="0 0 ${W} ${H + 44}" role="img" aria-label="${esc(`${l.name} cut from west to east: the water lies at ${t.level} m, the edge ${Math.round(z[rim[0]] - t.level)} m above it in the west and ${Math.round(z[rim[1]] - t.level)} m in the east.`)}">
    <path class="lk-ground" d="${ground}L${W - 10} ${H}L96 ${H}Z"/><path class="lk-lakecut" d="M${x(lake[0]).toFixed(1)} ${y(t.level).toFixed(1)}H${x(lake[1]).toFixed(1)}"/>
    <text class="lk-cutname" x="${((x(lake[0]) + x(lake[1])) / 2).toFixed(1)}" y="${(y(lake[1] - lake[0] > z.length / 6 ? t.level : Math.max(...z.slice(rim[0], rim[1] + 1))) - 14).toFixed(1)}" text-anchor="middle">${esc(l.name)}</text>${mark(rim[0], true)}${mark(rim[1], false)}
    ${ticks.map((h) => `<text x="88" y="${(y(h) + 7).toFixed(1)}" text-anchor="end">${h} m</text>`).join("")}${Array.from({ length: Math.floor(wide / step) + 1 }, (_, i) => `<text x="${x((i * step) / km).toFixed(1)}" y="${H + 30}" text-anchor="middle">${i * step}${i ? "" : " km"}</text>`).join("")}</svg>
    <figcaption>The ${l.hollow ? "hollow" : "crater"} from west to east, through the middle of the lake. Heights are stretched ${steeper} times. The bottom of the lake is not drawn: we have no open soundings of it.</figcaption></figure>`;
}

/** A lake that swells and shrinks: how much of it was water for so many months. */
export const seasonSays = (s: Seasons, least: number): string => { const row = s.months.find(([m]) => m === least) || s.months[0]; return least === 12 ? `Water all through ${s.year}: about ${num(row[1])} km².` : `Water for ${least === 1 ? "a month or more" : `${least} months or more`} of ${s.year}: about ${num(row[1])} km².`; };
export function seasonHtml(l: Lake, s: Seasons): string {
  const all = s.months, low = all[0][1], high = all[all.length - 1][1];
  return `<div class="lk-seasons"><h3>Its shore moves with the seasons</h3><p>Satellites saw open water on about ${num(low)} km² all through ${s.year}, and on ${num(high)} km² at least part of that year.</p>
    <div class="lk-season-row"><button type="button" class="btn btn-small" id="lk-play" aria-pressed="false">▶ Fill and empty</button><input type="range" id="lk-season" min="0" max="${all.length - 1}" value="${all.length - 1}" aria-label="How many months of ${s.year} the land was under water" aria-describedby="lk-season-says" /></div>
    <p id="lk-season-says" role="status">${esc(seasonSays(s, 1))}</p>
    <p class="lk-legend"><span>${SEASON_COLORS.map(([, c]) => `<i class="lk-season-key" style="background:${c}"></i>`).join("")} water for 1 to 12 months</span><span><i class="lk-keyever"></i>water seen there at some time since 1984 (${num(s.ever[0])} km²)</span><span><i class="lk-key lk-key0"></i>outline we count as the lake</span></p>
    <p class="rv-care">This shows how long each place was under water, not one month after another. ${esc(l.seasonNote || "")}</p></div>`;
}

/** A crater lake in words: what reaches it, and what does not. */
export const craterSays = (l: Lake, t: Topo): string => `Only rain that falls inside the red line can reach the lake: ${t.km2} km² of slopes beside ${t.water} km² of water. Everything outside it drains to other rivers. The line stands ${t.low - t.level} to ${t.high - t.level} m above the water.${l.inflows?.length ? ` Its stream, ${l.inflows.join(", ")}, rises inside the line too.` : l.inflowsNote ? ` ${l.inflowsNote}` : ""}${l.outflow ? ` Way out: ${l.outflow.replace(/^A /, "a ")}.` : ""}`;

/** What the map shows, in a sentence; also read out to those who do not see it. */
export function mapSays(doc: LakeDoc, st: MapState): string {
  const all = doc.shore?.lines.length || 0;
  if (st.one >= 0) {
    const s = doc.species[st.one], n = shoreCounts(doc, st.one).filter(Boolean).length, dots = s.p?.length || 0;
    if (st.mode === "shore" && s.only && n) return `${s.n} is recorded on ${n} of ${all} stretches of shore, shaded. ${s.only === 1 ? "We judge from the records that it lives mostly in the lake; no list says so. " : ""}Dots are its records, in ${many(dots, "place")}.`;
    return `${s.n}: each dot is a place with a record, ${many(dots, "place")} in all.${doc.shore && !s.only ? " It also lives in rivers, or may, so no shore is shaded." : ""}`;
  }
  if (st.mode === "shore" && doc.shore) return `Each shaded stretch is about ${doc.rules.stretchKm} km of shore. The darker it is, the more species that live only in this lake are recorded there. ${shoreCounts(doc).filter(Boolean).length} of ${all} stretches have some; each island is a stretch of its own.`;
  return `Each dot is a place with records, ${many(doc.points.length / 2, "place")} in all.`;
}

/** What the two colors of basins leave out. */
export function flowSays(l: Lake, doc: LakeDoc): string {
  if (doc.topo) return craterSays(l, doc.topo);
  const out = l.outflow ? `River out: ${l.outflow}.` : l.outflowNote || "";
  if (!doc.flow?.in) return `${l.inflows?.length ? `Rivers in: ${l.inflows.join(", ")}. ` : ""}${out} The land that drains into this lake is much smaller than one of these basins, so it is not drawn, and some streams of the basin at the outlet may run into the lake.`.trim();
  return `${l.inflows?.length ? `Rivers in, among others: ${l.inflows.join(", ")}. ` : ""}${out}${doc.flow.out ? " The basin at the outlet is colored whole, though some of its streams may run into the lake." : ""}`;
}

export function legendHtml(doc: LakeDoc, st: MapState): string {
  const line = (c: string, t: string) => `<span><i class="lk-key ${c}"></i>${t}</span>`, sp = doc.species[st.one];
  const shore = st.mode === "shore" && doc.shore ? (st.one < 0 ? BINS.map(([, t], i) => line(`lk-key${i + 1}`, `${t} species`)).join("") : sp.only === 2 ? line("lk-key3", "recorded on this stretch") : sp.only ? line("lk-keypale", "recorded here, lives mostly in the lake") : "") : "";
  const gap = shore ? line("lk-key0", "no record here, which is not proof that none live there") : "";
  return `${shore}${gap}${st.one >= 0 || st.mode === "dots" || !doc.shore ? `<span><i class="lk-keydot"></i>${st.one >= 0 ? "a record" : "a place with records"}</span>` : ""}${st.shoals && doc.shoals ? `<span><i class="lk-keyshoal"></i>shoal or bank, small ones ringed</span>` : ""}`;
}

/** The same picture for the detailed map: stretches with their colors, shoals, and the places with records. */
const BIN_COLORS = ["", "#9ec5f4", "#5598e7", "#256abf", "#0d366b"];
export function liveData(doc: LakeDoc, st: MapState): { shore: any; shoals: any; dots: any } {
  const of = (type: string, coordinates: any, properties: any) => ({ type: "Feature", properties, geometry: { type, coordinates } });
  const bound = st.one >= 0 ? doc.species[st.one].only || 0 : 2, by = st.mode === "shore" && bound ? shoreCounts(doc, st.one) : [];
  const spots = st.one >= 0 ? doc.species[st.one].p || [] : st.mode === "dots" ? doc.points.filter((_, i) => i % 2 === 0).map((_, i) => i) : [];
  return {
    shore: collection(by.flatMap((n, i) => (n ? [of("MultiLineString", decodeShape(doc.shore!.lines[i]), { i, c: BIN_COLORS[st.one < 0 ? binOf(n) : bound === 2 ? 3 : 1] })] : []))),
    shoals: collection(st.shoals && doc.shoals ? doc.shoals.list.flatMap((s, i) => [of("MultiPolygon", decodeShape(s.shape).map((r) => [[...r, r[0]]]), { i }), ...(s.at && s.km2 < 60 ? [of("Point", s.at, { i })] : [])]) : []),
    dots: collection(spots.map((i) => of("Point", [doc.points[2 * i], doc.points[2 * i + 1]], { i }))),
  };
}

/** The map of the site that holds most of the lake's fishes: the main map opens on it. */
export function mainMapOf(doc: LakeDoc): string {
  const n = new Map<string, number>();
  for (const s of doc.species) if (s.map && !NOT_FISH_MAPS.has(s.map)) n.set(s.map, (n.get(s.map) || 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] || "default";
}

// --- the page ------------------------------------------------------------------------------------------------------

const KINDS: Record<string, string> = { measured: "measured", published: "published", modeled: "modeled" };
const src = (doc: { sources: Sources }, id?: string) => { const s = id ? doc.sources[id] : null; return s ? `<a href="${esc(s.u)}">${esc(s.n)}</a>` : ""; };
const value = (f: LakeFact) => `${typeof f.value === "number" ? num(f.value) : esc(f.value)}${f.unit ? ` ${esc(f.unit)}` : ""}`;

const plainRiver = (n: string) => n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/^(st\.|saint) /, "saint ").replace(/^stung /, "").replace(/ river$/, "").trim();
/** The river basins along the shore by their river. "Lower Semliki" and "Chari near Blangwa" are of that river, tributaries and stretches of coast are not. */
export function riversOf(basins: [number, string][], nameOf: (id: number, pfaf: string) => string): Map<string, number> {
  const out = new Map<string, number>(), loose: [string, number][] = [];
  for (const [id, pfaf] of basins) {
    const n = plainRiver(nameOf(id, pfaf)), m = /^(?:lower )?([^,]+?)(?: (?:near|at) .+)?$/.exec(n);
    if (!m || /^(tributary|lake|basin|coast|river) |basin| and /.test(n)) continue;
    if (m[1] !== n) loose.push([m[1], id]); else if (!out.has(n)) out.set(n, id);
  }
  for (const [n, id] of loose) if (!out.has(n)) out.set(n, id);
  return out;
}
/** "Shire, to the Zambezi": the river links to its basin, when we know it, and a lake named after it to its page. */
export function waterHtml(text: string, basin: number | undefined, pages: LakeList, self = ""): string {
  const m = /^([^,(]+?)(?=\s*[,(]|$)([\s\S]*)$/.exec(text);
  const rest = (t: string) => esc(t).replace(/Lake [A-Z]\p{L}+/gu, (n) => { const to = pages.lakes.find((x) => x.name === n && x.id !== self); return to ? `<a href="${lakeUrl(to)}">${n}</a>` : n; });
  return m && basin ? `<a href="/river?basin=${basin}">${esc(m[1])}</a>${rest(m[2])}` : rest(text);
}
const riverIn = (text: string, rivers: Map<string, number>) => rivers.get(plainRiver(text.replace(/\s*[,(][\s\S]*$/, "")));

export function factsHtml(l: Lake, pages: LakePages, rivers: Map<string, number> = new Map(), way?: number): string {
  const row = (what: string, val: string, kind: string, from: string, note = "") => `<tr><th scope="row">${esc(what[0].toUpperCase() + what.slice(1))}</th><td>${val}${note ? `<div class="rv-care">${esc(note)}</div>` : ""}</td><td>${kind ? `<span class="lk-kind is-${kind}">${KINDS[kind]}</span> ` : ""}${from}</td></tr>`;
  return `<table class="lk-facts"><thead><tr><th scope="col">What</th><th scope="col">Value</th><th scope="col">Where it comes from</th></tr></thead><tbody>
    ${kindRows(l).map((k) => row(k.ask, esc(k.says), "", src(pages, k.s), k.n)).join("")}
    ${l.facts.map((f) => row(f.what, value(f), f.kind, src(pages, f.source), f.note)).join("")}
    ${l.inflows ? row("rivers in, among others", l.inflows.map((n) => waterHtml(n, riverIn(n, rivers), pages, l.id)).join(", "), "", src(pages, l.inflowSource)) : l.inflowsNote ? row("rivers in", esc(l.inflowsNote), "", src(pages, l.outflowSource)) : ""}
    ${l.outflow ? row("river out", waterHtml(l.outflow, way, pages, l.id), "", src(pages, l.outflowSource)) : l.outflowNote ? row("river out", esc(l.outflowNote), "", src(pages, l.outflowSource)) : ""}</tbody></table>
    <p class="rv-care">“Modeled” values are calculated from maps of the land, not measured in the lake. What no source tells us is left out.</p>`;
}

const pageOfSpecies = (s: LifeSpecies) => `/?dataset=${encodeURIComponent(s.map)}&report=species&species=${encodeURIComponent(s.key)}`;

/** 2027-01-01: a list and the records can give one introduced fish two names. We show both and do not choose. */
export const twinHtml = (r: LakeRow, same: Lake["same"] = []): string => same.filter((x) => x.record === r.s.name).map((x) => `<p>${esc(x.t)}</p>`).join("");

/** Above the list: which of its species the number at the top counts, and which it does not. */
export function subSays(rows: LakeRow[]): string {
  const c = lakeCounts(rows), other = rows.filter((r) => r.ev !== "uncertain" && !counts(r.s)).length;
  const not = [c.possible ? `${num(c.possible)} recorded only beside the lake` : "", c.uncertain ? `${num(c.uncertain)} that ${c.uncertain === 1 ? "needs" : "need"} checking` : "", other ? `${num(other)} of the sea` : ""].filter(Boolean);
  return `${many(c.here, "species", "species")} counted as living in the lake.${not.length ? ` Listed but not counted: ${inWords(not)}.` : ""} Few records do not mean few animals, and no record does not mean none.`;
}

/** What the three numbers at the top leave out, so that they agree with the lists below. */
export function tilesSay(rows: LakeRow[], unseen: LakeDoc["unseen"], same: Lake["same"] = []): { endemic: string; introduced: string } {
  const c = lakeCounts(rows), twin = same.some((x) => x.record && rows.some((r) => r.s.name === x.record) && unseen.some((u) => u[0] === x.list));
  const on = (st: string) => unseen.filter((u) => u[1] === st).length, beside = rows.filter((r) => r.ev === "possible" && r.s.standing === "introduced").length;
  const how = (n: number, had: number) => `${num(n)}${had ? " more" : ""}`, are = (n: number) => (n === 1 ? "is" : "are");
  const list = (n: number, had: number) => (n ? `<a href="#unseen">${how(n, had)}</a> ${are(n)} on its list, without a record` : "");
  return { endemic: list(on("endemic"), c.endemic), introduced: [c.maybe ? `${how(c.maybe, c.introduced)} possibly introduced, which our sources do not settle` : "", beside ? `${num(beside)} recorded only beside the lake` : "", list(on("introduced"), c.introduced)].filter(Boolean).join(", ") + (twin ? ". These may be one fish under two names" : "") };
}

/** Animals of the lake that its list does not cover, so that "only in this lake" is not read as an answer about them. */
export function unlistedSay(rows: LakeRow[]): string {
  const left = rows.filter((r) => inLake(r) && NOT_FISH_GROUPS.has(r.s.group) && r.ev !== "published" && r.s.group !== "mammal" && r.s.group !== "croc"), n = (g: string) => left.filter((r) => r.s.group === g).length;
  return left.length ? `${inWords(othersCounted(n))} not assessed` : "";
}

/** The box "Lake" of a dammed lake counts names, the top of the page counts species that surely live in it. */
export function whyTwoNumbers(h: History, rows: LakeRow[], since: number): string {
  const by = new Map(rows.flatMap((r) => [r.s.key, ...r.s.joined.map((j) => j.key)].map((k) => [k, r] as [string, LakeRow])));
  const names = h.species.filter((s) => s[6] > 0), top = rows.filter(inLake), sure = names.filter((s) => by.has(s[0]) && inLake(by.get(s[0])!)).length, loose = names.filter((s) => by.has(s[0]) && !inLake(by.get(s[0])!)).length, rest = names.length - sure - loose;
  const more = top.filter((r) => !names.some((s) => s[0] === r.s.key || r.s.joined.some((j) => j.key === s[0]))).length;
  if (names.length === top.length && !loose && !rest && !more) return "";
  return `<p class="lk-two">Why ${num(names.length)} species since ${since} here, and ${num(top.length)} at the top of the page? This count takes every name recorded in the lake or within reach of its shore. ${[`${num(sure)} of them are counted at the top`, loose ? `${num(loose)} ${loose === 1 ? "is" : "are"} recorded only beside the lake or ${loose === 1 ? "needs" : "need"} checking` : "", rest ? `${num(rest)} ${rest === 1 ? "has" : "have"} no map of ours or ${rest === 1 ? "goes" : "go"} by another name now` : ""].filter(Boolean).join(", ")}.${more ? ` The top also counts ${num(more)} ${more === 1 ? "animal" : "animals"} whose records we have not sorted by time.` : ""}</p>`;
}

export function rowHtml(r: LakeRow, open: boolean, withMap = true, same: Lake["same"] = []): string {
  const { s, d } = r, e = evidenceOf(r.ev, r.bare);
  return `<li class="lk-row"><button type="button" data-sp="${esc(s.key)}" aria-expanded="${open}"><span class="lk-name">${s.common ? `<strong>${esc(s.common)}</strong> ` : ""}<em>${esc(s.name)}</em>${kindHtml(s, esc)}</span>
      <span class="lk-tags">${onlyHere(r) && withMap ? `<span class="life-badge lk-only">Only in this lake</span>` : ""} ${standingBadgeHtml(s, esc)} ${iucnHtml(s.iucn, esc, false, s.standing === "introduced")}${withMap && r.ev !== "published" ? ` <span class="lk-ev is-${r.ev}" title="${esc(e.about)}">${esc(e.name)}</span>` : ""}</span>
      <span class="lk-nums">${many(s.count, "record")} <small>${esc(yearsText(s))}</small></span></button><a class="lk-go" href="${esc(pageOfSpecies(s))}" aria-label="${esc(s.name)}: species page and world map" title="Species page and world map">Species page</a>
    ${open ? `<div class="lk-more"><p>${esc(s.why || "Nothing we have says people brought it.")}</p>${twinHtml(r, same)}${s.standing === "introduced" && THREATENED.has(s.iucn) ? `<p>The IUCN Red List code is for the species as a whole, worldwide. It says nothing about the ones brought to this lake.</p>` : ""}${withMap ? `<p>${esc(e.about)} Records: ${esc(whereText(d))}.${s.group === "croc" ? " Crocodilians are protected from trade, so we do not mark their places here." : s.group === "mammal" ? ` ${isBlurred(s.name) ? "Its places are kept back, because poachers look for it or very few are left." : "It may have been in the water, on the bank or on land close by: the records do not say which."}` : ""}</p>${d.only === 1 ? `<p>At least four in five of its records in the whole world are from this lake, so we take it to live mostly here. That is our reading of the records, not a published statement.</p>` : ""}` : `<p>Records: ${[d.z[0] ? `${num(d.z[0])} from rivers and streams close to the shore, by their labels` : "", d.z[1] ? `${num(d.z[1])} farther up the drainage` : ""].filter(Boolean).join(", ")}.</p>`}
      <p class="rv-actions">${withMap && d.p?.length ? `<button type="button" class="btn btn-small btn-primary" data-show="${esc(s.key)}">Show on the lake map</button>` : ""}<a class="btn btn-small" href="${esc(pageOfSpecies(s))}">Species page and world map</a><a class="btn btn-small" href="${esc(genusUrl(s.name.split(" ")[0]))}">The genus ${esc(s.name.split(" ")[0])}</a></p>${referencesHtml(s, !NOT_FISH_GROUPS.has(s.group), esc)}</div>` : ""}</li>`;
}

// --- a lake that people made ---------------------------------------------------------------------------------------

export interface Lived { k: string; n: string; map: string; was: number; now: number; filling: boolean; undated: number }
/** Species of the river that the lake still has, of the river only, and of the lake only. */
export function livesOf(h: History): { both: Lived[]; only: Lived[]; since: Lived[] } {
  const all = h.species.map(([k, n, , map, before, filling, now, undated]): Lived => ({ k, n, map, was: before + filling, now, filling: !before && filling > 0, undated }));
  return { both: all.filter((s) => s.was && s.now), only: all.filter((s) => s.was && !s.now), since: all.filter((s) => !s.was && s.now) };
}
const CLAIMS = { records: ["Change in the records", "What the records here show. Who looked, where and how often differs between the two times, so this alone proves nothing."], documented: ["Documented change", "A study found it."], inferred: ["Inferred", "Likely from what is known. Not shown."], unverified: ["Not verified", "Said, but we found no source that shows it."] } as const;

export function damHtml(l: Lake, dam: Dam, doc: LakeDoc, pages: { sources: Sources }, rows: LakeRow[] = []): string {
  const h = doc.history!, p = h.periods, lives = livesOf(h), near = new Set(doc.elsewhere.map((s) => s.k)), claim = (kind: keyof typeof CLAIMS) => `<span class="lk-claim is-${kind}" title="${esc(CLAIMS[kind][1])}">${CLAIMS[kind][0]}</span>`;
  const row = (what: string, val: string, from = "") => `<tr><th scope="row">${what}</th><td>${val}</td><td>${from}</td></tr>`;
  const box = (name: string, when: string, [n, species, trips]: [number, number, number]) => `<div><dt>${name}<small>${when}</small></dt><dd>${many(species, "species", "species")}</dd><p>${many(n, "record")} from ${many(trips, "day and place", "days and places")}</p></div>`;
  const list = (title: string, note: string, rows: Lived[], say: (s: Lived) => string) => `<details${rows.length < 16 ? " open" : ""}><summary><h4>${title}: ${rows.length}</h4></summary><p class="rv-sub">${note}</p><ul class="bag-places gn-cols">${rows.map((s) => `<li><a href="/?dataset=${esc(encodeURIComponent(s.map))}&amp;report=species&amp;species=${esc(encodeURIComponent(s.k))}"><em>${esc(s.n)}</em></a> <span class="rv-care">${say(s)}</span></li>`).join("")}</ul></details>`;
  const inStreams = lives.only.filter((s) => near.has(s.k)).length;
  return `<section class="rv-sec" id="dam" aria-labelledby="dam-h"><h2 id="dam-h">The ${esc(dam.name.replace(/^The /, ""))}, and life before and after it</h2>
    <ol class="lk-dates">${dam.dates.map((d) => `<li><strong>${esc(d.when)}</strong> <span>${esc(d.what)} <small>${src(pages, d.s)}</small></span></li>`).join("")}</ol>
    <table class="lk-facts"><tbody>${row("River dammed", esc(dam.river))}${dam.height ? row("Height of the dam", `${num(dam.height)} m`, src(pages, dam.heightSource)) : ""}${dam.purpose ? row("Built for", esc(dam.purpose), src(pages, dam.purposeSource)) : ""}${dam.passage ? row("Can fishes get past?", esc(dam.passage), src(pages, dam.passageSource)) : ""}</tbody></table>
    <h3>Who was recorded, and when</h3><p>${esc(dam.periods.why)} So we call a record “river” up to ${dam.periods.before} and “lake” from ${dam.periods.after}. All were made where the lake is now, or within ${doc.rules.shoreKm * 1000} m of its shore.</p>
    <dl class="lk-times">${box("River", `to ${dam.periods.before}`, p.before)}${box("Lake filling", `${dam.periods.before + 1} to ${dam.periods.after - 1}`, p.filling)}${box("Lake", `since ${dam.periods.after}`, p.after)}${p.undated[0] ? box("No year given", "not counted", p.undated) : ""}</dl>${rows.length ? whyTwoNumbers(h, rows, dam.periods.after) : ""}
    <p>${h.even ? `With ${counted(h.even[0], "record")} drawn from each time, one would expect about ${num(Math.round(h.even[1]))} species from the river and ${num(Math.round(h.even[2]))} from the lake.` : `These numbers can’t be set against each other. ${dam.periods.unlike ? esc(dam.periods.unlike) : !p.before[0] ? "GBIF has no record of a named species here from before the dam." : p.before[2] < doc.rules.compareTrips ? `The river was sampled on only ${many(p.before[2], "day and place", "days and places")} here before the dam.` : "Too few records come from one of the two times."} The lists below say who was found, not how life changed.`}</p>
    <p>${claim("records")} <span class="rv-care">${CLAIMS.records[1]}</span></p>
    ${p.before[0] || p.filling[0] ? list(p.before[0] ? "In the river before, and in the lake since" : "While the lake filled, and in the lake since", "Recorded in both times. Names here are as GBIF gives them.", lives.both, (s) => `${s.was} then, ${s.now} since`) : ""}
    ${p.before[0] || p.filling[0] ? list(p.before[0] ? "Before the lake only, not recorded in it since" : "Only while the lake filled, not recorded since", `That does not mean they are gone from here. ${inStreams ? `${inStreams} of them ${inStreams === 1 ? "is" : "are"} recorded in the rivers around the lake.` : ""}`, lives.only, (s) => `${many(s.was, "record")}${s.filling ? ", while the lake filled" : ""}${s.undated ? `, and ${s.undated} without a year` : ""}${near.has(s.k) ? ", also in the rivers around" : ""}`) : ""}
    ${list("Only since there is a lake", "Some were brought in, some came from the sea, and some surely lived in the river all along without being noted. Not all of these names have been checked.", lives.since, (s) => many(s.now, "record"))}
    ${dam.claims.length ? `<h3>What studies found</h3><ul class="lk-claims">${dam.claims.map((c) => `<li>${claim(c.kind)} ${esc(c.t)} <small>${src(pages, c.s)}</small></li>`).join("")}</ul>` : ""}</section>`;
}

/** Animals of the lake that no map of ours holds, such as Baikal's seal. */
export const beyondHtml = (l: Lake, doc: LakeDoc, pages: { sources: Sources }): string => (l.beyond?.length ? `<div class="rv-panel"><h3>Also in this lake</h3>${l.beyond.map((b) => { const n = doc.beyond?.find(([name]) => name === b.name)?.[1]; return `<p><strong>${esc(b.common)}</strong> <em>${esc(b.name)}</em>. ${esc(b.t)} <small>${src(pages, b.s)}</small>${n ? ` <a href="${esc(gbifTaxonUrl(b.col) || gbifBackboneUrl(b.gbif))}">${many(n, "record")} on GBIF</a> in and right beside the lake.` : ""} We have no map of it, so it is not in the numbers above.</p>`; }).join("")}</div>` : "");

/** Where the records of a group read apart from the others lie: every one of them, so that the parts add up (2027-01-02). */
export function addedSay(n: Record<string, number>): string {
  const said = new Set(["lake", "label", "shore", "inflow", "catchment", "before", "vague", "out"]), rest = sum(Object.entries(n).filter(([k]) => !said.has(k)).map(([, v]) => v));
  return inWords(([[(n.lake || 0), "inside the outline"], [(n.label || 0), "near by, by its label"], [(n.shore || 0), "on the shore"], [(n.inflow || 0), "in a stream or pond at the shore"], [(n.catchment || 0), "elsewhere on the land that drains into it"],
    [(n.before || 0), "from before the lake or undated"], [(n.vague || 0), "too vague to place"], [(n.out || 0) + rest, "left out for the reasons above"]] as [number, string][]).filter(([k]) => k).map(([k, t]) => `${num(k)} ${t}`));
}

/** What decides where a record goes, in words: the rules of lake_life.py. */
export function rulesHtml(l: Lake, doc: LakeDoc, pages: LakePages): string {
  const r = doc.rules, z = doc.zones, list = src(pages, l.listSource);
  return `<ol class="lk-rules">
    <li><strong>In the lake: ${num(z.lake || 0)} records.</strong> The point lies inside the outline.</li>
    <li><strong>On the shore: ${num(z.shore || 0)}.</strong> Within ${r.shoreKm * 1000} m of it, or within the record's own stated error up to ${r.statedKm} km. Lake fishes are often pinned to the beach they were landed on, so we count these as the lake's when a list names the species for this lake.</li>
    <li><strong>Near by, by its label: ${num(z.label || 0)}.</strong> Up to ${r.labelKm} km off, but the label names this lake. Many old records carry the point of a town.</li>
    <li><strong>A river at the shore: ${num(z.inflow || 0)}.</strong> The label speaks of a river, stream or pond. Not counted as the lake.</li>
    ${z.river || z.undated ? `<li><strong>Before the lake was full, or without a year: ${num((z.river || 0) + (z.undated || 0))}.</strong> Not counted as the lake. <a href="#dam">They are listed by time above</a>.</li>` : ""}
    <li><strong>Elsewhere in the drainage: ${num(z.catchment || 0)}.</strong> Listed apart, never in the lake's numbers.</li>
    <li><strong>Left out: ${num((z.vague || 0) + (z.out || 0))}.</strong> The middle of a country, an error of more than ${r.tooVagueKm} km without the lake's name, an aquarium, or land that drains elsewhere.</li>${Object.entries(doc.added || {}).map(([map, n]) => { const all = Object.values(n).reduce((a, b) => a + b, 0), many_ = otherAnimal(map)?.many || "species"; return `
    <li><strong>${esc(many_[0].toUpperCase() + many_.slice(1))}: ${counted(all, "record")} in and around the lake,</strong> not in the numbers above: ${esc(addedSay(n))}.</li>`; }).join("")}</ol>
    <p>${list ? `The list of this lake's species: ${list}.${l.listAbout ? ` ${esc(l.listAbout)}` : ""} ` : ""}${(l.others || []).map((o) => `For its ${esc(o.what)}: ${src(pages, o.source)}.${o.about ? ` ${esc(o.about)}` : ""} `).join("")}We say “only in this lake” when a list does, never because GBIF has no record elsewhere.</p>
    ${doc.shore ? `<p><strong>Shaded shores.</strong> A record within ${r.besideShoreKm} km of the shore counts for the nearest stretch, unless its stated error is more than ${r.tooVagueKm} km. Records farther out are shown as dots only. Reefs and islets too small for the outline may be missing.</p>` : ""}
    <p>${num((doc.unnamed.at || 0))} records here are not named to species.${doc.givenBack ? ` ${counted(doc.givenBack, "fish", "fishes")} of the Academy of Natural Sciences in Philadelphia lost their species names on GBIF in December 2026; we read them from the museum's own entries.` : ""}</p>
    <p>${esc(NATIVE_SHORT)}</p>`;
}

/** The table to take away. The lake's FishBase list may not be passed on (CC BY-NC), so what rests on it is left out. */
export function csvOf(l: Lake, doc: LakeDoc, rows: LakeRow[], around: LakeRow[], pages: LakePages, origin: string): string {
  const open = !["fishbase", "fb-range"].includes(l.listSource || ""), cell = (v: any) => { const t = String(v ?? ""); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const head = ["scientific_name", "everyday_name", "group", "family", "catalogue_of_life_key", "where", ...(open ? ["evidence", "only_in_this_lake", "standing"] : []), "iucn_red_list", "records_in_outline", "records_on_shore", "records_nearby_label", "records_river_at_shore", "records_elsewhere_in_drainage", "first_year", "last_year"];
  const line = (r: LakeRow, far: boolean) => [r.s.name, r.s.common, groupName(r.s.group), r.s.family, r.s.key, far ? "surrounding drainage only" : sum(r.d.z.slice(0, 1)) ? "lake" : "beside the lake only", ...(open ? [far ? "" : r.ev, !far && onlyHere(r) ? "yes" : "", labelName(r.s)] : []), r.s.iucn, ...(far ? ["", "", "", r.d.z[0], r.d.z[1]] : [r.d.z[0], r.d.z[1], r.d.z[2], "", ""]), r.s.first || "", r.s.last || ""];
  const about = [`${l.name} (${l.id}), species recorded in and around it. ${origin}${lakeUrl(l)}`, `Records: GBIF.org, read through its search on ${doc.read}. Largest datasets: ${doc.datasets.map(([k, t, n]) => `${t} (https://www.gbif.org/dataset/${k}, ${n})`).join("; ")}`,
    `Rules: on shore = within ${doc.rules.shoreKm} km of the outline, or within the stated error up to ${doc.rules.statedKm} km; nearby label = up to ${doc.rules.labelKm} km and the label names the lake.`, `Outline: ${doc.about.lake.drawn ? "Global Surface Water 1.4, EC JRC/Google" : "HydroLAKES v1.0, CC BY 4.0"}.`, "Names: Catalogue of Life. Threat status: IUCN Red List, for the species worldwide. It does not depend on whether the species is native or introduced in this lake.",
    open ? `List of the lake's species: ${pages.sources[l.listSource || ""]?.n || ""} ${pages.sources[l.listSource || ""]?.u || ""}` : "Native, introduced and endemic are on the page but not in this table: they rest on FishBase, whose license (CC BY-NC) does not let us pass them on here."];
  return ["\ufeff" + head.join(","), ...rows.map((r) => line(r, false).map(cell).join(",")), ...around.map((r) => line(r, true).map(cell).join(",")), ...about.map((t) => `#,${cell(t)}`)].join("\r\n");
}

function countryName(code: string): string { try { return new Intl.DisplayNames(["en"], { type: "region" }).of(code) || code; } catch (_err) { return code; } }
const inWords = (p: string[]) => (p.length < 2 ? p.join("") : `${p.slice(0, -1).join(", ")} and ${p[p.length - 1]}`);

const FEW = 30;
async function start(): Promise<void> {
  const $ = (id: string): any => document.getElementById(id);
  const out = $("lk-out"), ask = new URLSearchParams(window.location.search), wanted = ask.get("id") || ask.get("name") || "";
  if (!wanted) { window.location.replace("/lakes"); return; }
  let pages: LakePages, l: LakeCard | null, doc: LakeDoc;
  try {
    pages = await readJson("/lake-pages.json");
    l = findLake(pages, wanted);
    if (!l) {
      $("lk-title").textContent = "We have no page for this lake yet";
      out.innerHTML = `<p class="rv-lead">“${esc(wanted)}” is not among the ${pages.lakes.length} lakes with a page. <a href="/lakes">See the lakes</a>, or look for <a href="/river">the rivers around it</a>.</p>`;
      return;
    }
    if (ask.get("id") !== l.id) { ask.delete("name"); ask.set("id", l.id); window.history.replaceState(null, "", `/lake?${ask}`); }
    doc = await readJson(`/lake-${l.id}.json`, 20000);
    if (!doc?.species) throw new Error("no data");
    pages = { ...pages, sources: doc.about.sources };
  } catch (_err) { out.innerHTML = `<p class="banner">This lake could not be read just now. Please try again in a moment.</p>`; return; }
  const lake = wholeLake(l, doc), region = String(doc.basins[0]?.[0] || "")[0];
  const [li, native, riverNames] = await Promise.all([lite(), nativity(region).catch(() => null), names(region).catch(() => null)]);
  const listName = pages.sources[lake.listSource || ""]?.s || "a published list";
  const { life, rows } = rowsOf(doc.species, doc.basins, doc.years, doc.countries, li, native, listName, false, Boolean(lake.dam), pages.sources, lake.box);
  if (!lake.listSource) for (const r of rows) r.bare = true;
  const far = rowsOf(doc.elsewhere, doc.catchment, {}, doc.countries, li, native, "", true, false, {}, lake.box), around = byLakeList(far.rows, doc.unseen, listName).filter((r) => counts(r.s)).sort((a, b) => b.s.count - a.s.count);
  const c = lakeCounts(rows), tiles = tilesSay(rows, doc.unseen, lake.same), unlisted = unlistedSay(rows), index = new Map(doc.species.map((s, i) => [s.k, i]));
  const filter: LifeFilter = { group: "", standing: "", query: "" };
  let only = false, all = false, open = "", evidence: Evidence | "" = "", allAround = false;
  const state: MapState = { mode: doc.shore ? "shore" : "dots", one: index.get(ask.get("species") || "") ?? -1, shoals: Boolean(doc.shoals) };
  document.title = `${lake.name}: its animals, shores and facts · basinmap.org`;
  const groups = groupsOf(pages, lake.id), before = doc.history ? livesOf(doc.history).only.length : 0;
  $("lk-title").textContent = lake.name;
  const other = lake.names.filter((n) => !lake.name.includes(n));
  const inCountry = (c: string) => `<a href="/?dataset=${encodeURIComponent(mainMapOf(doc))}&amp;report=country&amp;country=${esc(c)}">${esc(countryName(c))}</a>`;
  $("lk-where").innerHTML = [esc(lake.type), inWords(lake.countries.map(inCountry)), ...groups.map((g) => `<a href="/lakes?group=${g.slug}">${esc(g.name)}</a>`), other.length ? `also called ${esc(inWords(other.slice(0, 4)))}` : ""].filter(Boolean).join(" · ");
  const tall = doc.box[3] - doc.box[1] > (doc.box[2] - doc.box[0]) * 0.7;
  const hole = lake.hollow ? "hollow" : "crater";
  const mapped = rows.filter((r) => r.d.p?.length && r.ev !== "uncertain").sort((a, b) => a.s.name.localeCompare(b.s.name));
  out.innerHTML = `<p class="rv-lead">${esc(lake.intro)}</p>${(LAKE_STORIES[lake.id] || []).map(([id, name]) => `<p class="lk-story">Watch the story: <a href="/stories#${id}">${esc(name)}</a></p>`).join("")}
    <dl class="lk-big"><div><dt>species recorded in the lake</dt><dd>${num(c.here)}</dd><p>${esc(c.animals)}${c.possible ? `. <a href="#species">${num(c.possible)} more</a> ${c.possible === 1 ? "is" : "are"} recorded only beside it` : ""}${doc.unseen.length > c.here ? `. <a href="#unseen">${num(doc.unseen.length)} more are on its list</a>` : ""}</p></div>
      ${doc.history?.periods.before[0] ? `<div><dt>recorded here only before the lake</dt><dd>${num(before)}</dd><p><a href="#dam">River and lake compared</a></p></div>` : `<div><dt>known only from this lake</dt><dd>${c.endemic ? num(c.endemic) : "–"}</dd><p>${[c.endemic ? `say${new Set(rows.filter((r) => inLake(r) && onlyHere(r)).map((r) => r.d.by)).size > 1 ? "" : "s"} ${esc(inWords([listName, ...new Set<string>(rows.filter((r) => inLake(r) && onlyHere(r) && r.d.by).map((r) => pages.sources[r.d.by!]?.s || ""))]))}` : "none that a list confirms", tiles.endemic, unlisted ? esc(unlisted) : ""].filter(Boolean).join(". ")}</p></div>`}
      <div><dt>brought in by people</dt><dd>${num(c.introduced)}</dd><p>with records here${tiles.introduced ? `. ${tiles.introduced}` : ""}</p></div>
      <div><dt>only in the rivers around it</dt><dd>${num(around.length)}</dd><p>not counted for the lake</p></div></dl>
    ${lake.missing ? `<p class="rv-former lk-missing">${esc(lake.missing)}</p>` : ""}${(lake.notes || []).map((n) => `<p class="rv-former">${esc(n.t)} <span class="rv-former-src">${src(pages, n.s)}</span></p>`).join("")}
    <section class="rv-sec lk-map ${tall ? "is-tall" : "is-wide"}" id="map" aria-labelledby="map-h"><div class="lk-side"><h2 id="map-h">${doc.shore ? "Along its shores" : "Where the records are"}</h2>
        ${doc.shore ? `<div class="life-chips" role="group" aria-label="What the map shows"><button type="button" class="life-chip" data-mode="shore">Shaded shores</button><button type="button" class="life-chip" data-mode="dots">All records as dots</button></div>` : ""}
        <label class="lk-pick">Show one species <select id="lk-one"><option value="">${doc.shore ? "All that live only here" : "All species"}</option>${mapped.map((r) => `<option value="${esc(r.s.key)}">${esc(r.s.name)}${r.s.common ? ` (${esc(r.s.common)})` : ""}</option>`).join("")}</select></label>
        ${doc.shoals ? `<label class="lk-check"><input type="checkbox" id="lk-shoals" checked /> Shoals and banks</label>` : ""}
        <p id="lk-says" role="status"></p><div class="lk-legend" id="lk-legend"></div><div id="lk-stretch"></div>
        ${doc.shoals ? `<p class="rv-care">${esc(shoalsSay(doc.shoals))} ${src(pages, lake.shoalSource)}</p>` : `<p class="rv-care">Shoals and banks inside the lake are not on this map: we have no open depth measurements for it yet.</p>`}</div>
      <div class="lk-pic"><p class="lk-main"><a class="btn btn-primary" id="lk-main">Open on the main map</a> <span class="rv-care">with every layer and the land around the lake</span></p>
        <div class="lk-frame"><div id="lk-pic"></div><div id="lk-live" hidden></div><div class="lk-zoom"><button type="button" data-zoom="1" aria-label="Zoom in">+</button><button type="button" data-zoom="-1" aria-label="Zoom out">−</button></div></div>
        <div id="lk-tools" hidden><div class="life-chips" role="group" aria-label="Background"><button type="button" class="life-chip on" data-land="terrain" aria-pressed="true">Terrain</button><button type="button" class="life-chip" data-land="satellite" aria-pressed="false">Satellite</button><button type="button" class="life-chip" data-whole="0">${doc.topo ? `The ${hole}` : "The lake"}</button><button type="button" class="life-chip" data-whole="1">${doc.topo ? "The land around" : doc.flow?.in ? "All the land that drains to it" : "The way its water leaves"}</button>${doc.topo ? `<button type="button" class="life-chip" data-tilt="1" aria-pressed="false">Tilt</button>` : ""}</div>
          <p class="lk-layers">${[doc.topo ? ["topo", `Heights and the edge of the ${hole}`] : ["basins", "Basins of rivers in and out"], ["rivers", "Rivers"], ["lakes", "Other lakes"], ["names", "Names"], ...(doc.seasons ? [["seasons", "Water by season"]] : [])].map(([id, t]) => `<label class="lk-check"><input type="checkbox" data-layer="${id}" checked /> ${t}</label>`).join("")}</p>
          <p class="lk-legend lk-flow">${doc.topo ? `<span><i style="--c:${RIM_COLOR}"></i>edge of the land that drains into the lake</span><span><i class="lk-keycontour"></i>same height, a line every ${doc.topo.step} m</span>` : `${doc.flow?.in ? `<span><i style="--c:${IN_COLOR}"></i>its rivers run into the lake</span>` : ""}${doc.flow?.out ? `<span><i style="--c:${OUT_COLOR}"></i>the lake’s water leaves through here${lake.reverses ? ", and comes back in the rains" : ""}</span>` : ""}`}</p>
          <p class="rv-care">${doc.topo ? "" : `${esc(flowSays(lake, doc))} `}Click ${doc.topo ? "" : "a basin, "}a river, a dot or another lake for more.</p></div>${doc.topo ? `<p>${esc(craterSays(lake, doc.topo))}</p>${cutSvg(lake, doc.topo)}` : ""}${doc.seasons ? seasonHtml(lake, doc.seasons) : ""}
        <p class="rv-care">Lake outline: ${lake.drawn ? `water at least half of the time, 1984–2021. ${src(pages, lake.drawn)}` : "HydroLAKES (CC BY 4.0)"}${doc.seasons ? `, widened by the water of ${doc.seasons.year}. ${src(pages, "gsw")}` : ""}. ${doc.topo ? "Heights: made from Copernicus WorldDEM-30 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018, provided under COPERNICUS by the European Union and ESA; all rights reserved. They follow the treetops, not the ground, so they are good to some 10 m." : "Basins: HydroBASINS."}<span id="lk-towns"> Towns: GeoNames.</span> North is up.</p></div></section>
    <section class="rv-sec" id="species" aria-labelledby="sp-h"><h2 id="sp-h">Species of the lake</h2><p class="rv-sub" id="lk-sub"></p>
      <div class="life-chips" id="lk-groups"></div><div class="life-chips" id="lk-stand"></div><div class="life-chips" id="lk-evs"></div>
      <div class="col-find"><label class="sr-only" for="lk-q">Find a species of this lake</label><input id="lk-q" type="search" placeholder="Find a species here" autocomplete="off" spellcheck="false" /><button type="button" class="btn btn-small" id="lk-csv">Download the list (CSV)</button></div>
      <ul class="lk-list" id="lk-list"></ul><div id="lk-all"></div>${beyondHtml(lake, doc, pages)}</section>
    ${lake.dam && doc.history ? damHtml(lake, lake.dam, doc, pages, rows) : ""}
    ${doc.unseen.length ? `<section class="rv-sec" id="unseen"><details${doc.unseen.length > c.here ? " open" : ""}><summary><h2>On the list, without a record in the lake: ${doc.unseen.length}</h2></summary><p class="rv-sub">${src(pages, lake.listSource)} names these for the lake. GBIF has no record of them in it that we could place, or has them under a name we could not match.</p>
      <ul class="bag-places gn-cols">${doc.unseen.map(([n, st, near]) => `<li><em>${esc(n)}</em> <span class="rv-care">${st === "endemic" ? "only in this lake" : esc(st)}${near ? ", recorded in the rivers around" : ""}${(lake.same || []).filter((x) => x.list === n).map((x) => `. ${esc(x.t)}`).join("")}</span></li>`).join("")}</ul></details></section>` : ""}
    <section class="rv-sec" id="around" aria-labelledby="ar-h"><h2 id="ar-h">Only in the rivers around it</h2><p class="rv-sub">${many(around.length, "species", "species")} recorded in the ${lake.catchment === "crater" ? "rivers near this lake" : "land that drains to this lake"}, with no record in the lake itself. They are not counted above.${lake.catchmentNote ? ` ${esc(lake.catchmentNote)}` : ""}</p>
      <ul class="lk-list" id="lk-around"></ul><div id="lk-around-all"></div>
      ${doc.basins.length ? `<p>River basins ${lake.catchment === "crater" ? "here" : "along its shores"}: ${doc.basins.map(([id, pfaf]) => { const n = riverNames ? nameOfBasin(riverNames, { hybas_id: String(id), pfaf_id: pfaf })?.name : ""; return `<a href="/river?basin=${id}">${esc(n || `basin ${id}`)}</a>`; }).join(" · ")}</p>` : ""}</section>
    <section class="rv-sec" id="facts" aria-labelledby="fa-h"><h2 id="fa-h">What kind of lake it is</h2>${factsHtml(lake, pages, riversOf(doc.basins, (id, pfaf) => (riverNames && nameOfBasin(riverNames, { hybas_id: String(id), pfaf_id: pfaf })?.name) || ""), doc.flow?.way[0]?.[0])}${connectionsHtml(doc.ties, esc)}</section>
    <section class="rv-sec" id="how" aria-labelledby="how-h"><h2 id="how-h">How we decide what lives in the lake</h2>${rulesHtml(lake, doc, pages)}
      <h3>Where the records come from</h3><p>GBIF, read on ${new Date(`${doc.read}T12:00:00Z`).toLocaleDateString("en-US", { dateStyle: "long" })}: ${many(doc.sets, "dataset")}. The largest: ${doc.datasets.slice(0, 8).map(([k, t, n]) => `<a href="https://www.gbif.org/dataset/${esc(k)}">${esc(t)}</a> (${num(n)})`).join(", ")}.</p></section>`;
  $("lk-sub").innerHTML = subSays(rows);

  const v = viewOf(doc.topo ? craterBox(doc.topo) : doc.box);
  let zoom = 1, cx = 0.5, cy = 0.5;
  const place = () => {
    const svg = $("lk-svg"), side = sideOf(v), W = v.w + 2 * side, H = v.h + 46, w = W / zoom, h = H / zoom;
    cx = Math.max(0.5 / zoom, Math.min(1 - 0.5 / zoom, cx)); cy = Math.max(0.5 / zoom, Math.min(1 - 0.5 / zoom, cy));
    svg.setAttribute("viewBox", `${-side + cx * W - w / 2} ${cy * H - h / 2} ${w} ${h}`);
    svg.style.setProperty("--z", String(zoom));
    svg.querySelectorAll(".lk-dot").forEach((d: any) => d.setAttribute("r", String(dotSize(doc, state.one) / Math.sqrt(zoom) ** 1.4)));
    svg.classList.toggle("zoomed", zoom > 1);
  };
  let live: LiveMap | null = null;
  const leading = mainMapOf(doc), at = speciesAt(doc.species);
  const drawMap = () => {
    if (live) live.draw(liveData(doc, state)); else $("lk-pic").innerHTML = mapSvg(lake, doc, state, v);
    const one = doc.species[state.one];
    $("lk-main").href = one ? mainMapUrl(lake, one.map || leading, one.n, doc.topo) : mainMapUrl(lake, leading, "", doc.topo);
    $("lk-says").textContent = mapSays(doc, state);
    $("lk-legend").innerHTML = legendHtml(doc, state);
    $("lk-stretch").innerHTML = "";
    $("lk-one").value = state.one >= 0 ? doc.species[state.one].k : "";
    out.querySelectorAll("[data-mode]").forEach((b: any) => { const on = b.dataset.mode === state.mode; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
    if (!live) place();
  };
  const drawList = () => {
    const pool = evidence ? rows.filter((r) => r.ev === evidence) : rows, by = new Map(pool.map((r) => [r.s.key, r]));
    // uncertain ones are marked doubtful: shown under their own button, or when typed by name
    const left = (evidence === "uncertain" ? pool.map((r) => r.s).filter((s) => !filter.query || `${s.name} ${s.common}`.toLowerCase().includes(filter.query.toLowerCase())) : filterLife(pool.map((r) => r.s), filter)).filter((s) => !only || onlyHere(by.get(s.key)!)).map((s) => by.get(s.key)!)
      .filter((r) => evidence || filter.query.length > 2 || r.ev !== "uncertain");
    const shown = { ...life, species: rows.filter((r) => r.ev !== "uncertain" && (!evidence || r.ev === evidence)).map((r) => r.s) };
    const beside = evidence ? undefined : { is: (s: LifeSpecies) => by.get(s.key)?.ev === "possible", says: "beside it" };
    $("lk-groups").innerHTML = groupChipsHtml(shown, filter, esc, beside);
    $("lk-stand").innerHTML = (c.endemic ? `<button type="button" class="life-chip${only ? " on" : ""}" id="lk-only" aria-pressed="${only}">Only in this lake <span>${c.endemic}</span></button>` : "") + standingChipsHtml(shown, filter, esc, beside);
    $("lk-evs").innerHTML = EVIDENCE.map(({ id }) => evidenceOf(id, !lake.listSource)).map((e) => { const n = rows.filter((r) => r.ev === e.id && (e.id === "uncertain" || counts(r.s))).length; return n ? `<button type="button" class="life-chip${evidence === e.id ? " on" : ""}" data-ev="${e.id}" aria-pressed="${evidence === e.id}" title="${esc(e.about)}">${esc(e.name)} <span>${n}</span></button>` : ""; }).join("");
    $("lk-list").innerHTML = (all ? left : left.slice(0, FEW)).map((r) => rowHtml(r, open === r.s.key, true, lake.same)).join("") || `<li>${esc(noneLeft(filter))}</li>`;
    $("lk-all").innerHTML = left.length > FEW && !all ? `<button type="button" class="btn" id="lk-more">Show all ${num(left.length)}</button>` : "";
  };
  const drawAround = () => {
    $("lk-around").innerHTML = (allAround ? around : around.slice(0, 12)).map((r) => rowHtml(r, open === r.s.key, false)).join("");
    $("lk-around-all").innerHTML = around.length > 12 && !allAround ? `<button type="button" class="btn" id="lk-around-more">Show all ${num(around.length)}</button>` : "";
  };
  const show = (key: string) => {
    state.one = key ? index.get(key) ?? -1 : -1;
    const u = new URLSearchParams(window.location.search);
    if (key) u.set("species", key); else u.delete("species");
    window.history.replaceState(null, "", `/lake?${u}${window.location.hash}`);
    drawMap();
  };
  const nameList = (list: LakeSpecies[], most: number) => `${list.slice(0, most).map((s) => `<button type="button" class="link-btn" data-show="${esc(s.k)}"><em>${esc(s.n)}</em></button>`).join(", ")}${list.length > most ? ` and ${list.length - most} more` : ""}`;
  const tellStretch = (i: number) => {
    const here = doc.shore!.sp[i].map((n) => doc.species[n]).filter((s) => s.only === 2);
    $("lk-stretch").innerHTML = `<div class="rv-panel"><h3>This stretch: ${many(here.length, "species", "species")} that live only in the lake</h3><p>${nameList(here, 60)}</p></div>`;
    return here;
  };
  const tell = (kind: "stretch" | "shoal" | "place", i: number): string => {
    if (kind === "shoal") return esc(shoalText(doc.shoals!.list[i]));
    if (kind === "stretch") { const here = tellStretch(i); return `<strong>This stretch of shore</strong><br>${many(here.length, "species", "species")} that live only in the lake: ${nameList(here, 6)}`; }
    const here = (at.get(i) || []).map((n) => doc.species[n]);
    return `<strong>${many(here.length, "species", "species")} recorded at this place</strong><br>${nameList(here, 12)}`;
  };
  out.addEventListener("click", (e: any) => {
    const b = e.target.closest("button, [data-stretch], [data-shoal]");
    if (!b) return;
    const d = b.dataset;
    if (d.mode) { state.mode = d.mode; if (state.one >= 0) show(""); else drawMap(); }
    else if (d.zoom) { zoom = Math.max(1, Math.min(16, zoom * (d.zoom === "1" ? 2 : 0.5))); place(); }
    else if (d.land) { live?.land(d.land); out.querySelectorAll("[data-land]").forEach((x: any) => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", String(x === b)); }); }
    else if (d.tilt) { const on = !b.classList.contains("on"); b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); live?.tilt(on); }
    else if (d.whole) live?.whole(d.whole === "1");
    else if (d.stretch) {
      out.querySelectorAll(".lk-picked").forEach((x: any) => x.classList.remove("lk-picked"));
      b.classList.add("lk-picked");
      tellStretch(Number(d.stretch));
    }
    else if (d.shoal) $("lk-stretch").innerHTML = `<div class="rv-panel"><p>${esc(shoalText(doc.shoals!.list[Number(d.shoal)]))}</p></div>`;
    else if (d.show) { show(d.show); $("map").scrollIntoView({ block: "start" }); }
    else if (d.sp) { open = open === d.sp ? "" : d.sp; drawList(); drawAround(); out.querySelector(`[data-sp="${CSS.escape(d.sp)}"]`)?.focus({ preventScroll: true }); }
    else if (d.lifeGroup !== undefined) { filter.group = d.lifeGroup; all = false; drawList(); }
    else if (d.lifeStanding) { filter.standing = filter.standing === d.lifeStanding ? "" : d.lifeStanding; all = false; drawList(); }
    else if (d.ev) { evidence = evidence === d.ev ? "" : d.ev; all = false; drawList(); }
    else if (b.id === "lk-only") { only = !only; all = false; drawList(); }
    else if (b.id === "lk-more") { all = true; drawList(); }
    else if (b.id === "lk-around-more") { allAround = true; drawAround(); }
    else if (b.id === "lk-csv") {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([csvOf(lake, doc, rows, around, pages, window.location.origin)], { type: "text/csv;charset=utf-8" }));
      a.download = `basinmap-${lake.id}-${lake.name.toLowerCase().replace(/[^a-z]+/g, "-")}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }
  });
  $("lk-one").addEventListener("change", (e: any) => { if (state.mode === "dots" && doc.shore) state.mode = "shore"; show(e.target.value); });
  const season = doc.seasons;
  if (season) {
    const slider = $("lk-season"), set = () => {
      const least = season.months[Number(slider.value)][0];
      $("lk-season-says").textContent = seasonSays(season, least); live?.season(least);
      $("lk-pic").querySelectorAll(".lk-season").forEach((p: any) => { p.style.display = Number(p.dataset.m) >= least ? "" : "none"; });
    };
    let timer = 0, step = -1;
    const stop = () => { window.clearInterval(timer); timer = 0; $("lk-play").textContent = "▶ Fill and empty"; $("lk-play").setAttribute("aria-pressed", "false"); };
    slider.addEventListener("input", () => { stop(); set(); });
    $("lk-play").addEventListener("click", () => {
      if (timer) { stop(); return; }
      $("lk-play").textContent = "❚❚ Stop"; $("lk-play").setAttribute("aria-pressed", "true");
      let turns = 0;
      timer = window.setInterval(() => { const at = Number(slider.value) + step; if (at < 0 || at >= season.months.length) { step = -step; if (++turns > 4) stop(); return; } slider.value = String(at); set(); }, 650);
    });
  }
  $("lk-tools").addEventListener("change", (e: any) => { if (e.target.dataset.layer) live?.show(e.target.dataset.layer, e.target.checked); });
  $("lk-shoals")?.addEventListener("change", (e: any) => { state.shoals = e.target.checked; drawMap(); });
  $("lk-q").addEventListener("input", (e: any) => { filter.query = e.target.value; drawList(); });
  let from: [number, number] | null = null; // dragging, once zoomed in
  $("lk-pic").addEventListener("pointerdown", (e: any) => { if (zoom > 1) from = [e.clientX, e.clientY]; });
  window.addEventListener("pointerup", () => { from = null; });
  $("lk-pic").addEventListener("pointermove", (e: any) => {
    if (!from) return;
    const box = $("lk-svg").getBoundingClientRect();
    cx -= (e.clientX - from[0]) / box.width / zoom; cy -= (e.clientY - from[1]) / box.height / zoom;
    from = [e.clientX, e.clientY];
    place();
  });
  drawMap(); drawList(); drawAround();
  // the detailed map takes the drawn one's place once it can be seen and has loaded; where it cannot, the drawn one stays
  const makeLive = async () => {
    const box = $("lk-live"), frame = box.parentElement;
    box.hidden = false; box.style.height = `${$("lk-pic").getBoundingClientRect().height}px`; frame.classList.add("is-loading");
    try {
      live = await liveMap(box, { lake, pages, outline: doc.outline, flow: doc.flow, topo: doc.topo, seasons: doc.seasons, basins: doc.catchment.length ? doc.catchment : doc.basins, at: await dataAt(), esc, tell,
        nameOf: (id, pfaf) => (riverNames ? nameOfBasin(riverNames, { hybas_id: id, pfaf_id: pfaf })?.name || "" : "") });
      frame.classList.add("is-live"); $("lk-pic").innerHTML = ""; $("lk-tools").hidden = false; $("lk-towns").hidden = true;
      drawMap();
    } catch (_err) { live = null; (box as any).map?.remove(); box.hidden = true; box.innerHTML = ""; }
    frame.classList.remove("is-loading");
  };
  const near = new IntersectionObserver((seen) => { if (seen.some((x) => x.isIntersecting)) { near.disconnect(); void makeLive(); } }, { rootMargin: "300px" });
  near.observe($("map"));
  if (window.location.hash.length > 1) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
}

if (typeof document !== "undefined" && document.getElementById("lk-out")) void start();
