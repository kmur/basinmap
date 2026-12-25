// 2026-12-20: the strip of active filters over the map: one chip for each thing that hides, fades or adds records
// or basins, each with × to undo it. Pure data here (tests/filterchips.test.mts); app.ts draws and wires it.
import { BASIS_OPTIONS, type RecordFilters } from "./recordfilters.ts";

export type ChipKind = "taxon" | "species" | "place" | "years" | "record" | "group" | "focus" | "reference" | "overlay";

export interface FilterChip {
  id: string; // "place", "years", "record:collector", "overlay:cichlids", ...
  kind: ChipKind;
  label: string;
  swatch?: string; // a colour (CSS)
  action?: string; // what clicking the label does, as its tooltip; none: the label is plain text
  removable: boolean;
}

export interface FilterChipState {
  taxon?: string | null; // the taxon shown, by name (full site only)
  species?: string; // the one species of the Filters panel
  place?: { names: string; mode: "only" | "fade" } | null;
  years?: { min: number; max: number; defaultMin: number; defaultMax: number } | null;
  records?: RecordFilters | null;
  livebearers?: boolean; // 2026-12-22: hidden on the killifish map
  focus?: { label: string; swatch?: string } | null;
  reference?: { name: string } | null; // 2026-12-21: the basin pinned as the reference for comparisons
  overlays?: { id: string; title: string; colour?: string }[];
}

type RecordKey = keyof RecordFilters;

const COLOUR = /^(#[0-9a-f]{3,8}|rgba?\([0-9., %]+\)|hsla?\([0-9., %deg]+\))$/i;

/** One chip per record filter in use, in the panel's order. */
export function recordFilterChips(f: RecordFilters): { key: RecordKey; label: string }[] {
  const out: { key: RecordKey; label: string }[] = [];
  const unc = (m: number) => (m >= 1000 ? `${m / 1000} km` : `${m} m`);
  if (f.basis.length) out.push({ key: "basis", label: f.basis.map((c) => (BASIS_OPTIONS.find((b) => b.code === c) || { label: c }).label.replace(/ \(.*\)$/, "")).join(" or ") });
  if (f.institution.trim()) out.push({ key: "institution", label: `Institution ${f.institution.trim()}` });
  if (f.licences.length) out.push({ key: "licences", label: `Licence ${f.licences.map((l) => (l === "cc0" ? "CC0" : l === "by" ? "CC BY" : "CC BY-NC")).join(" or ")}` });
  if (f.hideUndated) out.push({ key: "hideUndated", label: "Dated records only" });
  if (f.establishment.length) out.push({ key: "establishment", label: f.establishment.map((e, i) => {
    const t = e === "unstated" ? "establishment not stated" : e;
    return i ? t : t.charAt(0).toUpperCase() + t.slice(1);
  }).join(" or ") });
  if (f.typesOnly) out.push({ key: "typesOnly", label: "Type specimens only" });
  if (f.collector.trim()) out.push({ key: "collector", label: `Collector “${f.collector.trim()}”` });
  if (f.hideDateFlags) out.push({ key: "hideDateFlags", label: "No flagged dates" });
  if (f.hideNameFlags) out.push({ key: "hideNameFlags", label: "No uncertain name matches" });
  if (f.maxUncertainty > 0) out.push({ key: "maxUncertainty", label: `Uncertainty ≤ ${unc(f.maxUncertainty)}` });
  if (f.photosOnly) out.push({ key: "photosOnly", label: "With photos" });
  if (f.minConfidence === "high" || f.minConfidence === "medium") out.push({ key: "minConfidence", label: f.minConfidence === "high" ? "High confidence" : "Medium or high confidence" });
  if (f.showFar) out.push({ key: "showFar", label: "Far-off records shown" });
  return out;
}

/** The record filters with one of them back at its default. */
export function withoutRecordFilter(f: RecordFilters, key: string): RecordFilters {
  const blank: Record<string, any> = { basis: [], institution: "", licences: [], hideUndated: false, establishment: [], typesOnly: false,
    collector: "", hideDateFlags: false, hideNameFlags: false, maxUncertainty: 0, photosOnly: false, minConfidence: "", showFar: false };
  return key in blank ? { ...f, [key]: blank[key] } : { ...f };
}

/** The years asked for, in order and within the map's own. `fromChanged`: which box was changed last; it wins over the other. */
export function yearRange(from: any, to: any, all: [number, number], fromChanged: boolean): [number, number] {
  const read = (v: any, blank: number) => { const n = Math.round(Number(v)); return String(v ?? "").trim() && Number.isFinite(n) ? Math.min(Math.max(n, all[0]), all[1]) : blank; };
  const a = read(from, all[0]);
  const b = read(to, all[1]);
  return a <= b ? [a, b] : fromChanged ? [a, all[1]] : [all[0], b];
}

export function yearsLabel(y: { min: number; max: number; defaultMin: number; defaultMax: number }): string {
  if (y.min > y.defaultMin && y.max >= y.defaultMax) return `Since ${y.min}`;
  if (y.min <= y.defaultMin && y.max < y.defaultMax) return `Up to ${y.max}`;
  return `${y.min}–${y.max}`;
}

export function buildFilterChips(s: FilterChipState): FilterChip[] {
  const out: FilterChip[] = [];
  if (s.taxon) out.push({ id: "taxon", kind: "taxon", label: s.taxon, action: "Change the taxon", removable: true });
  if (s.species) out.push({ id: "species", kind: "species", label: s.species, action: "Open the filters", removable: true });
  if (s.place) out.push({ id: "place", kind: "place", label: s.place.mode === "fade" ? `${s.place.names} · others faded` : `${s.place.names} only`,
    action: s.place.mode === "fade" ? "Show only these records" : "Show the other places' records faded", removable: true });
  const y = s.years;
  if (y && (y.min > y.defaultMin || y.max < y.defaultMax)) out.push({ id: "years", kind: "years", label: yearsLabel(y), action: "Open the filters", removable: true });
  if (s.records) for (const r of recordFilterChips(s.records)) out.push({ id: `record:${r.key}`, kind: "record", label: r.label, action: "Open the filters", removable: true });
  if (s.livebearers) out.push({ id: "livebearers", kind: "group", label: "Livebearers hidden", removable: true });
  if (s.focus) out.push({ id: "focus", kind: "focus", label: s.focus.label, swatch: s.focus.swatch && COLOUR.test(s.focus.swatch) ? s.focus.swatch : undefined,
    action: "Show the legend", removable: true });
  if (s.reference) out.push({ id: "reference", kind: "reference", label: `Reference: ${s.reference.name}`, action: "Compare with the reference basin", removable: true });
  for (const o of s.overlays || []) out.push({ id: `overlay:${o.id}`, kind: "overlay", label: `+ ${o.title}`, swatch: o.colour && COLOUR.test(o.colour) ? o.colour : undefined,
    action: "Other maps' records", removable: true });
  return out;
}

/** A chip's key for "the same chip as before" (an embed shows only what its viewer changed). */
export function chipKey(c: FilterChip): string {
  return `${c.id}|${c.label}`;
}

function esc(s: string): string {
  return String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch] as string));
}

/** The chips as buttons; "Clear filters" from two removable chips up (2026-12-22: "Clear all" read like Reset). */
export function chipsHtml(chips: FilterChip[], extra = ""): string {
  if (!chips.length) return extra;
  const items = chips.map((c) => {
    const sw = c.swatch ? `<span class="fc-swatch${c.kind === "overlay" ? " fc-ring" : ""}" style="${c.kind === "overlay" ? "border-color" : "background"}:${c.swatch}"></span>` : "";
    const label = c.action
      ? `<button type="button" class="fc-label" data-chip-act="${esc(c.id)}" title="${esc(c.action)}">${sw}${esc(c.label)}</button>`
      : `<span class="fc-label">${sw}${esc(c.label)}</span>`;
    const x = c.removable ? `<button type="button" class="fc-x" data-chip-remove="${esc(c.id)}" aria-label="Remove filter: ${esc(c.label)}">×</button>` : "";
    return `<span class="fc-chip fc-${c.kind}">${label}${x}</span>`;
  }).join("");
  const all = chips.filter((c) => c.removable).length >= 2 ? `<button type="button" class="link-btn fc-all" data-chip-act="all">Clear filters</button>` : "";
  return items + all + extra;
}
