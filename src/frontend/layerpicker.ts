// 2026-12-20: the "Colour basins by" picker: a popover (a bottom sheet on phones, short in embeds) listing every
// colouring by group, each with a one-line hint and a small colour sample. The <select> stays in the page as the
// keyboard and screen-reader fallback and as the one source of the list: the picker reads its groups and options.
// Pure helpers, unit-tested in tests/layerpicker.test.mts.

/** One line on what each colouring shows, for choosing it (the legend's own notes say what it does not tell). */
export const LAYER_HINTS: Record<string, string> = {
  none: "Basin outlines only, over the terrain",
  all_fishes: "How many kinds of fish are recorded, over every map",
  fish_studied: "Where fishes have been well searched for, and where a short list means little",
  fish_narrow: "The fishes a river cannot afford to lose (species with records in at most three river basins of the world)",
  fish_urgent: "Where protecting one river can save a species (IUCN CR, EN, VU, with records in at most three river basins)",
  fish_priority: "Conservation priority: narrow ranges, threat and sampling together",
  env_precip_mm: "Yearly rainfall",
  env_air_temp_c: "Yearly mean air temperature",
  month_air_temp: "Step or play through the year",
  month_precip: "Wet and dry months, step by step",
  season_wet: "How many months are wet",
  season_dry: "How many months are dry",
  occurrence_count: "How many GBIF records each basin has",
  species_count: "How many species each basin has",
  threatened_count: "Species the IUCN Red List calls threatened (IUCN CR, EN, VU)",
  sparse_records: "Basins with few or old records: places worth a look",
  introduced_species: "Basins with species their publishers call introduced",
  introduced_count: "How many records are stated as introduced",
  env_elevation_m: "Average height above sea level",
  env_forest_pc: "Share of the basin under forest",
  env_lake_pc: "Share of the basin under lakes (limnicity)",
  env_protected_pc: "Share of the basin protected",
  env_human_footprint: "Human pressure, 2009",
  env_slope_deg: "How steep the land is",
  env_aridity_index: "Rainfall against what the air can evaporate (aridity index, P/PET)",
  env_karst_pc: "Often harder water (exposed carbonate rock, karst)",
  env_inundation_pc: "The most land seen under water (floodplain inundation, long-term maximum)",
  env_wetland_pc: "Share of the basin mapped as wetland",
  env_groundwater_cm: "How far down the water table is (modelled)",
  env_lithology: "The rock covering most of the basin (dominant surface rock, GLiM)",
  env_soil_water_min_pc: "Where land dries out each year (annual killifishes)",
  env_soil_water_pc: "Year-round soil moisture",
  env_runoff_mm: "What the basin itself sheds each year (land surface runoff)",
  env_cropland_pc: "Share of the basin in cropland",
  env_urban_pc: "Share of the basin built up (urban area)",
  env_ecoregion: "Regions with distinct freshwater fish faunas, named (FEOW)",
};

/** A CSS background for a colouring's sample: hard stops for bands and classes, a blend for ramps, none for outlines. */
export function swatchCss(colors: string[], hard: boolean): string {
  const cs = (colors || []).filter((c) => typeof c === "string" && /^#[0-9a-f]{3,8}$|^rgba?\(/i.test(c));
  if (!cs.length) return "transparent";
  if (cs.length === 1) return cs[0];
  if (!hard) return `linear-gradient(90deg, ${cs.join(", ")})`;
  const step = 100 / cs.length;
  return `linear-gradient(90deg, ${cs.map((c, i) => `${c} ${(i * step).toFixed(1)}% ${((i + 1) * step).toFixed(1)}%`).join(", ")})`;
}

export interface PickerItem { id: string; label: string; hint: string; swatch: string }
export interface PickerGroup { label: string; items: PickerItem[] }

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));

/** The picker's list: groups as the select orders them, the chosen colouring marked. */
export function pickerHtml(groups: PickerGroup[], selected: string): string {
  return groups.filter((g) => g.items.length).map((g) => `<div class="lp-group" role="group" aria-label="${esc(g.label)}">
    <div class="lp-group-label">${esc(g.label)}</div>
    ${g.items.map((it) => `<button type="button" class="lp-item${it.id === selected ? " active" : ""}" role="option" aria-selected="${it.id === selected}" data-lp="${esc(it.id)}">
      <span class="lp-swatch${it.id === "none" ? " lp-outline" : ""}" style="background:${esc(it.swatch)}" aria-hidden="true"></span>
      <span class="lp-text"><span class="lp-name">${esc(it.label)}</span>${it.hint ? `<span class="lp-hint">${esc(it.hint)}</span>` : ""}</span>
    </button>`).join("")}
  </div>`).join("");
}
