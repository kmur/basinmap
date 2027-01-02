// 2026-12-24: how a river's species are shown, on the basin card and on the river page alike. Strings in, HTML out;
// unit-tested in tests/riverlife.test.mts.
import { kindHtml } from "./fishkinds.ts";
import { NATIVE_LABELS, STANDINGS, THREATENED, countLabels, counts, groupsHere, isLabel, labelAbout, labelId, labelName, yearsText, type LifeSpecies, type RiverLife, type Standing, type StandingChoice } from "./riverlife.ts";
import { fitsTraits, traitsHtml, type TraitChoice } from "./traits.ts";

export type Esc = (s: any) => string;

export interface LifeFilter { group: string; standing: StandingChoice | ""; query: string; traits?: TraitChoice } // group "" and standing "": all

export const IUCN_NAMES: Record<string, string> = { CR: "Critically Endangered", EN: "Endangered", VU: "Vulnerable", NT: "Near Threatened", LC: "Least Concern", DD: "Data Deficient", NE: "Not evaluated", EX: "Extinct", EW: "Extinct in the Wild" };

/** The species a filter leaves. Doubtful ones and sea fishes, marked so, show only under their own button or when typed by name. */
export function filterLife(species: LifeSpecies[], f: LifeFilter): LifeSpecies[] {
  const q = f.query.trim().toLowerCase();
  return species.filter((s) => (!f.group || s.group === f.group) && (f.standing ? isLabel(s, f.standing) : counts(s) || q.length >= 3) && fitsTraits(s.traits, f.traits)
    && (!q || [s.common, s.name, s.family, ...s.joined.map((j) => j.name)].some((t) => t.toLowerCase().includes(q))));
}

export function standingBadgeHtml(s: LifeSpecies, esc: Esc): string {
  const id = labelId(s);
  return `<span class="life-badge is-${id}" title="${esc(s.why || labelAbout(id))}">${esc(labelName(s))}</span>`;
}

export function iucnHtml(code: string, esc: Esc, all = false, introduced = false): string {
  const risk = THREATENED.has(code) || code === "NT" || code === "EX" || code === "EW";
  if (!all && !risk) return "";
  const away = introduced && risk; // 2027-01-01: the code is the species' own, whatever its standing here
  return `<span class="iucn-badge iucn-${esc(code)}${away ? " is-away" : ""}" title="IUCN Red List, worldwide: ${esc(IUCN_NAMES[code] || code)}${away ? ". It is for the species as a whole and says nothing about the ones people brought here" : ""}">${esc(code)}${away ? " worldwide" : ""}</span>`;
}

/** 2027-01-02: species that the list shows and the total leaves out, such as those recorded only beside a lake. They get a number of
 * their own on each button, so that the first numbers add up to the total of the page. */
export interface Apart { is: (s: LifeSpecies) => boolean; says: string }
const numbers = (n: number, more: number, apart: Apart | undefined, esc: Esc) => `<span>${n}</span>${more && apart ? ` <small>+${more} ${esc(apart.says)}</small>` : ""}`;

/** Buttons for the groups present. Counts follow the standing chosen. */
export function groupChipsHtml(life: RiverLife, f: LifeFilter, esc: Esc, apart?: Apart): string {
  const pool = life.species.filter((s) => (f.standing ? isLabel(s, f.standing) : counts(s)) && fitsTraits(s.traits, f.traits));
  const n = new Map<string, number>(), more = new Map<string, number>();
  for (const s of pool) for (const g of ["", s.group]) { const m = apart?.is(s) ? more : n; m.set(g, (m.get(g) || 0) + 1); }
  const chip = (id: string, name: string) => `<button type="button" class="life-chip${f.group === id ? " on" : ""}" data-life-group="${esc(id)}" aria-pressed="${f.group === id}">${esc(name)} ${numbers(n.get(id) || 0, more.get(id) || 0, apart, esc)}</button>`;
  const shown = groupsHere(life.species.map((s) => (!counts(s) ? { ...s, standing: "maybe" as Standing } : s))).filter((g) => n.get(g.id) || more.get(g.id) || g.id === f.group);
  return chip("", "All groups") + shown.map((g) => chip(g.id, g.name)).join("");
}

/** Buttons for native (all, documented, presumed), introduced, possibly introduced, sea fishes and uncertain records. */
export function standingChipsHtml(life: RiverLife, f: LifeFilter, esc: Esc, apart?: Apart): string {
  const pool = life.species.filter((s) => (!f.group || s.group === f.group) && fitsTraits(s.traits, f.traits));
  const c = countLabels(pool.filter((s) => !apart?.is(s))), more = countLabels(pool.filter((s) => apart?.is(s)));
  const all = countLabels(life.species);
  const both = all.native && all.presumed; // "All native" only where there are two kinds of it
  const chips: { id: StandingChoice; name: string; about: string }[] = [...STANDINGS.filter((s) => s.id === "wild" && (both || f.standing === "wild")).map((s) => ({ ...s, name: "All native" })), ...NATIVE_LABELS, ...STANDINGS.filter((s) => s.id !== "wild")];
  return chips.filter((s) => all[s.id]).map((s) => `<button type="button" class="life-chip is-${s.id}${f.standing === s.id ? " on" : ""}" data-life-standing="${s.id}" aria-pressed="${f.standing === s.id}" title="${esc(s.about)}">${esc(s.name)} ${numbers(c[s.id], more[s.id], apart, esc)}</button>`).join("");
}

/** 2026-12-24: the choices by size, food and habits (traits.ts), over the species the buttons above leave. */
export function traitChoicesHtml(life: RiverLife, f: LifeFilter, open: boolean, esc: Esc): string {
  return traitsHtml(filterLife(life.species, { ...f, traits: undefined, query: "" }), f.traits || {}, open, esc);
}

/** One species: everyday name first, the scientific name as a link to its species page. */
export function speciesRowHtml(s: LifeSpecies, link: (s: LifeSpecies) => string, esc: Esc, allCodes = false): string {
  const was = s.joined.length ? `<div class="life-note" title="${esc(s.note)}">Joined with ${s.joined.map((j) => `<em>${esc(j.name)}</em> (${j.count.toLocaleString("en-US")})`).join(", ")}: one fish, renamed</div>` : "";
  return `<li class="life-row is-${s.standing}">
      <div class="life-names">${s.common ? `<strong>${esc(s.common)}</strong> ` : ""}${link(s)}${kindHtml(s, esc)} ${standingBadgeHtml(s, esc)} ${iucnHtml(s.iucn, esc, allCodes, s.standing === "introduced")}${was}</div>
      <div class="life-nums">${s.count.toLocaleString("en-US")} <span class="sr-only">${s.count === 1 ? "record" : "records"}, </span><small>${esc(yearsText(s))}</small></div></li>`;
}

export function noneLeft(f: LifeFilter): string {
  return f.query ? `No species here matches “${f.query}”.` : "No species of this kind here.";
}
