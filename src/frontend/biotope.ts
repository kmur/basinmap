// 2026-12-26: the sums and sentences of /habitat, the Habitat and Biotope Explorer (habitat.ts draws it). Three scales are
// kept apart throughout: a whole range, a whole river basin, and one collecting place. Only the last says anything of the
// water a fish was in, and only as far as its collector wrote it down. Pure functions, unit-tested in tests/biotope.test.mts.
import { countMonths, MONTH_NAMES, MONTH_SHORT, monthMask, SEASON_DEFAULTS } from "./climate.ts";
import { fmt } from "./profile.ts";
import type { Ring } from "./minimap.ts";

const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : more}`;

// --- the year -----------------------------------------------------------------------------------------------

const twelve = (v: any): number[] | null => (Array.isArray(v) && v.length === 12 && v.every((x) => x !== null && x !== "" && Number.isFinite(Number(x)) && Number(x) > -999) ? v.map(Number) : null);

/** The runs of months in a mask, round the turn of the year, the longest first: "June to September", "March to May and November". */
export function runsText(mask: number): string {
  if ((mask & 0xfff) === 0xfff) return "all year";
  const at = (i: number) => Boolean(mask & (1 << ((i + 12) % 12)));
  const runs = Array.from({ length: 12 }, (_, i) => i).filter((i) => at(i) && !at(i - 1)).map((i) => { let n = 1; while (at((i + n) % 12)) n++; return [i, n]; }).sort((x, y) => y[1] - x[1] || x[0] - y[0]);
  return runs.map(([i, n]) => (n === 1 ? MONTH_NAMES[i] : `${MONTH_NAMES[i]} to ${MONTH_NAMES[(i + n - 1) % 12]}`)).join(" and ");
}

/** The rain of a basin's year in plain words. Thresholds as on the map: up to 50 mm is a dry month, 100 mm or more a rainy one. */
export function rainWords(precip: any): string {
  const p = twelve(precip);
  if (!p) return "";
  const dry = monthMask(p, SEASON_DEFAULTS.dry, "dry"), wet = monthMask(p, SEASON_DEFAULTS.wet, "wet");
  const d = countMonths(dry), w = countMonths(wet);
  const top = MONTH_NAMES[p.indexOf(Math.max(...p))], low = MONTH_NAMES[p.indexOf(Math.min(...p))];
  if (d === 12) return "Little rain or snow all year: no month has more than 50 mm. Its rivers live on other water: melting snow, springs, wetter land upstream or short floods.";
  if (w === 12) return `Rain all year: every month has 100 mm or more, most in ${top}, least in ${low}.`;
  if (!d && w < 4) return `No dry season: every month has more than 50 mm of rain, most in ${top}, least in ${low}.`;
  const first = d ? `Dry season: ${runsText(dry)} (${many(d, "month")} with 50 mm of rain or less).` : "No dry month: every month has more than 50 mm of rain.";
  return `${first} ${w ? `Rainy season: ${runsText(wet)} (${many(w, "month")} with 100 mm or more), wettest in ${top}.` : `No month reaches 100 mm; the wettest is ${top}.`}`;
}

export function warmthWords(temp: any): string {
  const t = twelve(temp);
  if (!t) return "";
  const hi = Math.max(...t), lo = Math.min(...t);
  if (hi - lo < 3) return `The air is about as warm all year, ${fmt(lo)} to ${fmt(hi)} °C on average.`;
  return `The air averages ${fmt(lo)} °C in ${MONTH_NAMES[t.indexOf(lo)]} and ${fmt(hi)} °C in ${MONTH_NAMES[t.indexOf(hi)]}${lo < 0 ? ", so still water can freeze" : ""}.`;
}

/** How much of the basin lies under water, from the low to the high of a usual year (GIEMS-D15). */
export function floodWords(low: number | null, high: number | null, ever: number | null): string {
  if (low === null || high === null) return "";
  const most = ever !== null && ever > high ? `; ${fmt(ever)}% has been under water at some time` : "";
  if (high < 1) return `Hardly any land here floods in a usual year${most}.`;
  if (high - low < 1) return `About ${fmt(high)}% of the land is under water all year${most}.`;
  return `Water covers about ${fmt(low)}% of the land when it is lowest and ${fmt(high)}% when it is highest in a usual year${most}.`;
}

/** The middle of the wettest and of the driest month of the last whole year with pictures, to compare from space. */
export function seasonDates(precip: any, today: string): { wet: string; dry: string } | null {
  const p = twelve(precip);
  if (!p || Math.max(...p) - Math.min(...p) < 15) return null;
  const last = (month: number) => { const y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7)); return `${month + 1 < m ? y : y - 1}-${String(month + 1).padStart(2, "0")}-15`; };
  return { wet: last(p.indexOf(Math.max(...p))), dry: last(p.indexOf(Math.min(...p))) };
}

// --- the land -----------------------------------------------------------------------------------------------

export interface LandRow { label: string; value: string; note: string }

const ROCKS: Record<number, [string, string]> = { // GLiM classes: what they usually do to water, in general terms
  1: ["Loose sediments: sand, silt and clay", ""], 2: ["Basic volcanic rock, such as basalt", ""], 3: ["Sandstone, shale and similar", ""],
  4: ["Basic plutonic rock, such as gabbro", ""], 5: ["Mixed sedimentary rock", ""], 6: ["Limestone and other carbonate rock", "usually makes water hard and alkaline"],
  7: ["Acid volcanic rock, such as rhyolite", "usually gives soft water"], 8: ["Metamorphic rock, such as gneiss and schist", "usually gives soft water"], 9: ["Granite and similar rock", "usually gives soft water"],
  10: ["Intermediate volcanic rock, such as andesite", ""], 12: ["Volcanic ash and tuff", ""], 13: ["Intermediate plutonic rock, such as diorite", ""], 14: ["Rock salt and gypsum", "makes water rich in salts"],
};

/** A basin's land and water. `at`: its value for a BasinATLAS field, or null. */
export function landRows(at: (key: string) => number | null, eco: { name: string; about: string } | null, rock: number): LandRow[] {
  const out: LandRow[] = [];
  const pc = (key: string, label: string, note = "") => { const v = at(key); if (v !== null) out.push({ label, value: v > 0 && v < 1 ? "under 1%" : `${fmt(v)}%`, note }); };
  if (eco && eco.name) out.push({ label: "Freshwater ecoregion", value: eco.name, note: eco.about });
  if (ROCKS[rock]) out.push({ label: "Main rock or ground", value: ROCKS[rock][0], note: ROCKS[rock][1] ? `${ROCKS[rock][1]}; not a measurement` : "" });
  const e = at("elevation_m"), s = at("slope_deg");
  if (e !== null) out.push({ label: "Height above the sea", value: `${fmt(e)} m`, note: s === null ? "on average" : `on average; the land is ${s < 2 ? "flat" : s < 6 ? "gently sloping" : s < 15 ? "hilly" : "steep"}` });
  pc("forest_pc", "Forest");
  pc("wetland_pc", "Wetland");
  pc("lake_pc", "Lakes");
  const crop = at("cropland_pc"), past = at("pasture_pc"), town = at("urban_pc");
  if (crop !== null || past !== null) out.push({ label: "Farmland", value: [crop === null ? "" : `${fmt(crop)}% crops`, past === null ? "" : `${fmt(past)}% pasture`].filter(Boolean).join(", "), note: "around 2000" });
  if (town !== null && town >= 1) out.push({ label: "Built up", value: `${fmt(town)}%`, note: "" });
  const dam = at("regulation_pc");
  if (dam !== null) out.push({ label: "Dams upstream", value: dam < 1 ? "hold back hardly any water" : dam >= 150 ? `can hold about ${fmt(Math.round(dam / 10) / 10)} years of flow` : `can hold about ${fmt(Math.round(dam))}% of a year’s flow`, note: "" });
  pc("protected_pc", "Protected land", "2014");
  return out;
}

// --- collecting places -------------------------------------------------------------------------------------

export interface Find { key: string; lon: number; lat: number; date: string; month: number; year: number; collector: string; museum: string; locality: string; water: string; habitat: string; unsure: number } // unsure: metres, 0 not stated
export interface Place { id: string; lon: number; lat: number; name: string; water: string; habitats: string[]; finds: Find[]; dates: string[]; first: number; last: number; unsure: number }

/** What a collector wrote of the habitat, if it says something: not a number, a code or "unknown". */
export function habitatNote(raw: any): string {
  const t = String(raw ?? "").replace(/\[[A-Z ]+: ?[A-Z0-9?]{0,3}\]/g, "").replace(/\s+/g, " ").trim(); // "[SALINITY: F]"
  if (t.length < 3 || !/\p{L}{3}/u.test(t) || /^(unknown|not (given|recorded|stated|known)|n\/?a|none|null|undefined|no data|freshwater|fresh water|agua dulce|água doce|marine|aquatic|acu[áa]tico|inland waters?|river|water)\.?$/i.test(t)) return "";
  return t.length > 240 ? `${t.slice(0, 237).trimEnd()}…` : t;
}

/** One GBIF record as a find; null without coordinates, or for an animal that a keeper had. */
export function findOf(r: any): Find | null {
  const lon = Number(r?.decimalLongitude), lat = Number(r?.decimalLatitude);
  if (r?.decimalLongitude == null || r?.decimalLatitude == null || !Number.isFinite(lon) || !Number.isFinite(lat) || r.basisOfRecord === "LIVING_SPECIMEN" || r.basisOfRecord === "FOSSIL_SPECIMEN" || r.occurrenceStatus === "ABSENT") return null;
  const s = (v: any) => String(v ?? "").replace(/\s+/g, " ").trim();
  const day = /^\d{4}(-\d{2}(-\d{2})?)?/.exec(s(r.eventDate).split("/")[0])?.[0] || (r.year ? String(r.year) : "");
  const range = s(r.eventDate).includes("/") && s(r.eventDate).split("/")[0].slice(0, 10) !== s(r.eventDate).split("/")[1].slice(0, 10);
  const month = Number(r.month) || 0;
  return { key: s(r.key || r.gbifID), lon, lat, date: range ? day.slice(0, 7) : day, month: month >= 1 && month <= 12 ? month : 0, year: Number(r.year) || 0, collector: s(r.recordedBy).slice(0, 120),
    museum: s(r.institutionCode).slice(0, 40), locality: s(r.locality || r.verbatimLocality).slice(0, 220), water: s(r.waterBody).slice(0, 80), habitat: habitatNote(r.habitat), unsure: Number(r.coordinateUncertaintyInMeters) || 0 };
}

/** Finds at one position (to about 100 m) are one place. Places with a habitat note first, then those with a name, then those with most dated finds. */
export function placesOf(finds: Find[]): Place[] {
  const by = new Map<string, Find[]>();
  for (const f of finds) { const id = `${f.lat.toFixed(3)},${f.lon.toFixed(3)}`; const had = by.get(id); if (had) had.push(f); else by.set(id, [f]); }
  return [...by].map(([id, list]) => {
    const years = list.map((f) => f.year).filter(Boolean);
    const longest = (pick: (f: Find) => string) => list.map(pick).sort((a, b) => b.length - a.length)[0] || "";
    return { id, lon: list[0].lon, lat: list[0].lat, name: longest((f) => f.locality), water: longest((f) => f.water), habitats: [...new Set(list.map((f) => f.habitat).filter(Boolean))], finds: list,
      dates: [...new Set(list.map((f) => f.date).filter((d) => d.length === 10))].sort(), first: years.length ? Math.min(...years) : 0, last: years.length ? Math.max(...years) : 0, unsure: Math.max(0, ...list.map((f) => f.unsure)) };
  }).sort((a, b) => Number(b.habitats.length > 0) - Number(a.habitats.length > 0) || Number(Boolean(b.name)) - Number(Boolean(a.name)) || Number(b.dates.length > 0) - Number(a.dates.length > 0) || b.finds.length - a.finds.length || b.last - a.last || a.id.localeCompare(b.id));
}

/** Collecting days by month: many jars of one day at one place count once. */
export function monthsCaught(finds: Find[]): number[] {
  const out = Array(12).fill(0);
  const seen = new Set<string>();
  for (const f of finds) {
    const id = `${f.lat.toFixed(3)},${f.lon.toFixed(3)},${f.date}`;
    if (!f.month || f.date.length < 7 || seen.has(id)) continue;
    seen.add(id);
    out[f.month - 1]++;
  }
  return out;
}

/** "Collected here in 5 months of the year, most often in October." */
export function caughtWords(months: number[]): string {
  const all = months.reduce((a, n) => a + n, 0);
  if (!all) return "";
  const top = Math.max(...months), names = months.map((n, i) => [n, i]).filter(([n]) => n === top).map(([, i]) => MONTH_NAMES[i]);
  return `${many(all, "dated collection")} here, in ${many(months.filter(Boolean).length, "month")} of the year${all > 2 && names.length === 1 ? `, most often in ${names[0]}` : ""}. That shows when people collected, not when the fish is there.`;
}

const distance = (px: number, py: number, a: [number, number], b: [number, number]) => {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]], len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / len)) : 0;
  return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy);
};

/** Is a point in the shape, or within `slack` degrees of its line? The outlines are simplified, by about 2 km. */
export function inShape(rings: Ring[], lon: number, lat: number, slack = 0.03): boolean {
  let inside = false, near = false;
  for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[i], b = r[j];
    if (a[1] > lat !== b[1] > lat && lon < ((b[0] - a[0]) * (lat - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
    if (!near && distance(lon, lat, a, b) <= slack) near = true;
  }
  return inside || near;
}

const LAND = /^(Tetrapoda|Mammalia|Aves|Amphibia|Reptilia|Squamata|Testudines|Crocodylia|Crocodilia|Rhynchocephalia|Tunicata|Cephalochordata|Ascidiacea|Leptocardii)$/i;
const plain = (t: string) => t.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, " ").trim();

export interface With { key: string; name: string; n: number; same: boolean } // same: under the very place name of the fish's own record
/** The other fishes among GBIF's records of one position and day, by today's name (Catalogue of Life). A museum often gives
 *  one position to every stream around a town, so those whose record names the same place come first. */
export function withIt(results: any[], ownKey: string, checklist: string, names: string[]): With[] {
  const by = new Map<string, With>();
  const places = new Set(names.map(plain).filter((n) => n.length > 5));
  for (const r of results || []) {
    const c = r?.classifications?.[checklist];
    const line: any[] = Array.isArray(c?.classification) ? c.classification : [];
    const sp = line.find((x) => x.rank === "SPECIES");
    if (!sp || String(sp.key) === ownKey || r.occurrenceStatus === "ABSENT" || !line.some((x) => x.name === "Chordata") || line.some((x) => LAND.test(String(x.name)))) continue;
    const same = places.has(plain(String(r.locality || "")));
    const had = by.get(String(sp.key));
    if (had) { had.n++; had.same ||= same; } else by.set(String(sp.key), { key: String(sp.key), name: String(sp.name), n: 1, same });
  }
  return [...by.values()].sort((a, b) => Number(b.same) - Number(a.same) || a.name.localeCompare(b.name));
}

// --- the sheet to take along ------------------------------------------------------------------------------

export interface Sheet {
  fish: string; basin: string; url: string; date: string;
  range: string[]; year: string[]; months: { t: number[] | null; p: number[] | null } | null; land: LandRow[]; water: string;
  fishes: { name: string; common: string; note: string }[]; total: number;
  place: { name: string; at: string; dates: string; habitat: string[]; with: string[]; record: string } | null; downloads: string[];
}

/** Everything of the page about one river, as plain text with its sources: for a notebook, a club talk or a tank plan. */
export function sheetText(s: Sheet): string {
  const part = (title: string, lines: string[]) => (lines.filter(Boolean).length ? `\n${title}\n${"-".repeat(title.length)}\n${lines.filter(Boolean).join("\n")}\n` : "");
  const row = (name: string, v: number[] | null, digits: number) => (v ? `${name}${v.map((x) => x.toFixed(digits).padStart(6)).join("")}` : "");
  return `Habitat of ${s.fish}\n${s.basin}\n${s.url}\nSaved ${s.date}\n${part("Whole range (averages of whole river basins)", s.range)}${part("The year in this river basin (averages of 1950 to 2000)", [...s.year,
    ...(s.months ? [`        ${MONTH_SHORT.map((m) => m.padStart(6)).join("")}`, row("Air °C  ", s.months.t, 1), row("Rain mm ", s.months.p, 0)] : [])])}${part("Land and water of this river basin", s.land.map((l) => `${l.label}: ${l.value}${l.note ? ` (${l.note})` : ""}`))}${part("Water reported for the species", [s.water])}${s.place ? part("One collecting place", [s.place.name, s.place.at, s.place.dates,
    ...s.place.habitat.map((h) => `Habitat, in the collector’s words: ${h}`), s.place.with.length ? `Recorded there on the same day: ${s.place.with.join(", ")}` : "", s.place.record]) : ""}${part(`Native fishes recorded in the same river basin (${s.fishes.length} of ${s.total})`, s.fishes.map((f) => `${f.name}${f.common ? ` (${f.common})` : ""}${f.note ? `: ${f.note}` : ""}`))}${part("How to read this", [
    "A river basin holds many waters. Species of the same basin need not share a stream; at most those recorded at one place on one day were found together.",
    "Air temperature is not water temperature, and basin averages are not water chemistry. Before you set up a tank or go collecting, look for a description of the place itself.",
    "Native is our best estimate by published lists and rules; no expert has reviewed it."])}${part("Sources", ["Records: GBIF.org", ...s.downloads.map((d) => `https://doi.org/${d}`),
    "Climate and land: BasinATLAS v1.0 (Linke and others 2019, CC BY 4.0), climate from WorldClim 1.4", "Basins: HydroSHEDS (HydroBASINS)", s.water || s.fishes.length ? "Size, habits and reported water: FishBase (Froese and Pauly, 04/2025), CC BY-NC 4.0" : "", "Compiled by basinmap.org"])}`;
}
