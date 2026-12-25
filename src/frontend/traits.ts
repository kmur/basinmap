// 2026-12-24: size, food, place in the water and journeys of a river's fishes, to filter its species list by. Data:
// fish-traits.json (data-pipeline/fish_traits.py) from FishBase, CC BY-NC 4.0: a file of its own, and not used in embeds,
// which may stand on commercial pages. Pure helpers (unit-tested in tests/traits.test.mts).

export interface FishTraits {
  size: number; // greatest length known, cm; 0: not known
  food: string; // p plants and detritus, m both, a animals; "": not known
  place: string; // b bottom, n near the bottom and above it, o open water
  guild?: string; // tie to the sea: d travels between river and sea, p strictly freshwater family, s freshwater family that stands some salt, e family of the sea
  journey: string; // u up from the sea to spawn, d down to the sea, b between the two, r within rivers, n none
}

export type TraitId = keyof FishTraits;
export type TraitChoice = Partial<Record<TraitId, string>>;

interface TraitFilter { id: TraitId; name: string; missing: string; options: { id: string; name: string; fits: (t: FishTraits) => boolean }[]; }

export const TRAIT_FILTERS: TraitFilter[] = [
  { id: "size", name: "Size", missing: "size", options: [
    { id: "s", name: "Up to 10 cm (4 in)", fits: (t) => t.size > 0 && t.size <= 10 },
    { id: "m", name: "10 to 30 cm (4 to 12 in)", fits: (t) => t.size > 10 && t.size <= 30 },
    { id: "l", name: "30 cm to 1 m (1 to 3 ft)", fits: (t) => t.size > 30 && t.size <= 100 },
    { id: "x", name: "Over 1 m (3 ft)", fits: (t) => t.size > 100 }] },
  { id: "food", name: "Food", missing: "food", options: [
    { id: "a", name: "Mostly animals", fits: (t) => t.food === "a" },
    { id: "m", name: "Plants and animals", fits: (t) => t.food === "m" },
    { id: "p", name: "Mostly plants and debris", fits: (t) => t.food === "p" }] },
  { id: "place", name: "Place in the water", missing: "place in the water", options: [
    { id: "b", name: "On the bottom", fits: (t) => t.place === "b" },
    { id: "n", name: "Near the bottom and above it", fits: (t) => t.place === "n" },
    { id: "o", name: "Open water", fits: (t) => t.place === "o" }] },
  { id: "journey", name: "Journeys", missing: "journeys", options: [
    { id: "s", name: "Between river and sea", fits: (t) => "udb".includes(t.journey) && t.journey !== "" },
    { id: "r", name: "Within rivers", fits: (t) => t.journey === "r" },
    { id: "n", name: "None", fits: (t) => t.journey === "n" }] },
  // 2026-12-25: Myers's divisions, as ichthyologists use them to read a coastal river's list (FishBase, by family)
  { id: "guild", name: "Tie to the sea", missing: "tie to the sea", options: [
    { id: "p", name: "Strictly fresh water (primary)", fits: (t) => t.guild === "p" },
    { id: "s", name: "Fresh water, stands some salt (secondary)", fits: (t) => t.guild === "s" },
    { id: "d", name: "Travels between river and sea (diadromous)", fits: (t) => t.guild === "d" },
    { id: "e", name: "Family of the sea or river mouths (peripheral)", fits: (t) => t.guild === "e" }] },
];

const known = (t: FishTraits | null | undefined, id: TraitId): boolean => Boolean(t && t[id]);

export function traitsOf(doc: any, key: string): FishTraits | null {
  const r = doc && doc.species ? doc.species[key] : null;
  return Array.isArray(r) ? { size: Number(r[0]) || 0, food: String(r[1] || ""), place: String(r[2] || ""), journey: String(r[3] || ""), guild: String(r[4] || "") } : null;
}

type Traited = { key: string; traits?: FishTraits | null };

export function addTraits(species: Traited[], doc: any): void {
  for (const s of species) s.traits = traitsOf(doc, s.key);
}

export const traitsChosen = (c: TraitChoice | undefined): boolean => Boolean(c && Object.values(c).some(Boolean));

/** Does a species fit every choice made? One whose trait is not known never does. `but` leaves one filter out. */
export function fitsTraits(t: FishTraits | null | undefined, c: TraitChoice | undefined, but = ""): boolean {
  if (!c) return true;
  return TRAIT_FILTERS.every((f) => {
    const option = f.id !== but && c[f.id] ? f.options.find((o) => o.id === c[f.id]) : null;
    return !option || Boolean(t && option.fits(t));
  });
}

/** The fold-out with one choice per trait. pool: the species the other buttons leave. "" when none of them has traits. */
export function traitsHtml(pool: Traited[], c: TraitChoice, open: boolean, esc: (s: any) => string): string {
  const filters = TRAIT_FILTERS.filter((f) => c[f.id] || pool.some((s) => known(s.traits, f.id)));
  if (!filters.length) return "";
  const select = (f: TraitFilter) => {
    const here = pool.filter((s) => fitsTraits(s.traits, c, f.id));
    const options = f.options.map((o) => ({ ...o, n: here.filter((s) => s.traits && o.fits(s.traits)).length })).filter((o) => o.n || c[f.id] === o.id);
    return `<label>${esc(f.name)} <select data-life-trait="${f.id}"><option value="">any</option>${options.map((o) =>
      `<option value="${o.id}"${c[f.id] === o.id ? " selected" : ""}>${esc(o.name)} (${o.n})</option>`).join("")}</select></label>`;
  };
  const gaps = filters.filter((f) => c[f.id]).map((f) => ({ f, n: pool.filter((s) => !known(s.traits, f.id)).length })).filter((g) => g.n);
  const note = gaps.length ? `Left out because FishBase does not give it: ${gaps.map((g) => `${g.f.missing}, ${g.n} of ${pool.length} species`).join("; ")}.`
    : "Species that FishBase does not describe are left out once you choose.";
  return `<details class="life-traits"${open || traitsChosen(c) ? " open" : ""}><summary>Filter by size, food, habits and tie to the sea</summary>
    <div class="life-trait-row">${filters.map(select).join("")}${traitsChosen(c) ? `<button type="button" class="link-btn" data-life-trait-clear>Clear</button>` : ""}</div>
    <p class="muted-note">${esc(note)} Size is the greatest length known anywhere. The tie to the sea goes by family (Myers’s divisions), except for species known to travel. Source: <a href="https://www.fishbase.org">FishBase</a> (Froese and Pauly, 04/2025), CC BY-NC 4.0.</p></details>`;
}

const FOOD: Record<string, string> = { p: "eats mostly plants and debris", m: "eats plants and animals", a: "eats mostly animals" };
const PLACE: Record<string, string> = { b: "lives on the bottom", n: "lives near the bottom and above it", o: "lives in open water" };
const JOURNEY: Record<string, string> = { u: "comes up from the sea to spawn", d: "goes down to the sea to spawn", b: "moves between river and sea", r: "travels within rivers" };

/** One plain sentence for a species, or "". */
export function traitsText(t: FishTraits | null | undefined, family = ""): string {
  if (!t) return "";
  const size = t.size >= 100 ? `${(t.size / 100).toFixed(1).replace(/\.0$/, "")} m` : `${t.size} cm`;
  const inches = t.size >= 100 ? `${(t.size / 30.48).toFixed(1).replace(/\.0$/, "")} ft` : `${Math.max(1, Math.round(t.size / 2.54))} in`;
  const parts = [t.size ? `${family === "Potamotrygonidae" ? "is up to" : "grows to"} ${size} (${inches})${family === "Potamotrygonidae" ? " wide" : ""}` : "", FOOD[t.food] || "", PLACE[t.place] || "", JOURNEY[t.journey] || ""].filter(Boolean);
  if (!parts.length) return "";
  const text = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0];
  return `${text[0].toUpperCase()}${text.slice(1)}.`;
}

// --- 2026-12-24: the water a fish is reported from (fish-water.json, FishBase, CC BY-NC 4.0: not in embeds) ----------------

export interface FishWater { temp: [number | null, number | null]; ph: [number | null, number | null]; dh: [number | null, number | null]; note?: number }

export function waterOf(doc: any, key: string): FishWater | null {
  const r = doc && doc.species ? doc.species[key] : null;
  if (!Array.isArray(r)) return null;
  const at = (i: number): number | null => (typeof r[i] === "number" ? r[i] : null);
  return { temp: [at(0), at(1)], ph: [at(2), at(3)], dh: [at(4), at(5)], ...(at(6) ? { note: at(6)! } : {}) };
}

const rangeText = ([low, high]: [number | null, number | null]): string => {
  if (low === null && high === null) return "";
  if (low === null) return `up to ${high}`;
  if (high === null) return `from ${low}`;
  return low === high ? String(low) : low < 0 ? `${low} to ${high}` : `${low}–${high}`;
};

export const WATER_ABOUT = "What FishBase gives for the species as a whole, mostly from aquarium and field guides. It is not measured in these rivers, and a species without an entry is left blank.";

/** 2026-12-25: what to know about a temperature that does not fit the fish (fish_traits.py, warmth). */
export const waterNote = (w: FishWater | null): string => (w?.note === 1 ? "The temperatures join FishBase’s figures for the species and for its subspecies, because the first alone show only its warm end."
  : w?.note === 2 ? "Read the temperature with care: it does not fit what else FishBase says of this fish, and may be a summer or aquarium range, not the coldest or warmest water it lives in." : "");

/** The parts FishBase gives: [name, text, the same in other words]. */
export function waterParts(w: FishWater | null): [string, string, string][] {
  if (!w) return [];
  const f = (c: number | null) => (c === null ? null : Math.round(c * 1.8 + 32));
  const temp = rangeText(w.temp), ph = rangeText(w.ph), dh = rangeText(w.dh);
  return [temp && ["Water temperature", `${temp} °C`, `${rangeText([f(w.temp[0]), f(w.temp[1])])} °F`], ph && ["pH", ph, "7 is neutral; lower is acid"],
    dh && ["Hardness", `${dh} °dH`, "German degrees: under 8 is soft, over 18 is hard"]].filter(Boolean) as [string, string, string][];
}

/** One block for the species panel, page and printed report; "" when FishBase gives nothing. */
export function waterHtml(w: FishWater | null, esc: (s: any) => string): string {
  const parts = waterParts(w);
  if (!parts.length) return "";
  return `<div class="fish-water"><strong>FishBase reported range</strong><dl>${parts.map(([name, text, more]) =>
    `<div title="${esc(more)}"><dt>${esc(name)}</dt><dd>${esc(text)}${name === "Water temperature" ? ` <span class="muted">(${esc(more)})</span>` : ""}</dd></div>`).join("")}</dl>
    ${waterNote(w) ? `<p class="water-care">${esc(waterNote(w))}</p>` : ""}
    <p class="muted-note">${esc(WATER_ABOUT)} Source: <a href="https://www.fishbase.org" target="_blank" rel="noopener noreferrer">FishBase</a> (Froese and Pauly, 04/2025), CC BY-NC 4.0.</p></div>`;
}

/** The same in one sentence, or "". */
export function waterText(w: FishWater | null): string {
  const parts = waterParts(w);
  return parts.length ? `FishBase reported range: ${parts.map(([name, text, more]) => (name === "Water temperature" ? `water ${text} (${more})` : name === "pH" ? `pH ${text}` : `hardness ${text}`)).join(", ")}.${waterNote(w) ? ` ${waterNote(w)}` : ""}` : "";
}
