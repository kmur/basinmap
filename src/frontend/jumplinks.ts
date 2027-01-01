// 2026-12-21: a sticky row of section links at the top of long reports (species, basin, country): short labels for
// the reports' own headings. Links, not tabs: printing, copying and the full report still show every section.

const SHORT: [RegExp, string][] = [
  [/^climate/i, "Climate"],
  [/^habitat/i, "Habitat"],
  [/^other basin values/i, "Other values"],
  [/^records per year/i, "Years"],
  [/^(species checklist|species recorded|most recorded species|species\b)/i, "Species"],
  [/^stated as introduced/i, "Introduced"],
  [/^basins with records/i, "Basins"],
  [/^(on the same river|upstream)/i, "River"],
  [/^recorded in the same basins/i, "Same basins"],
  [/^in other maps/i, "Other maps"],
  [/^compared with/i, "Compared"],
  [/^countries/i, "Countries"],
  [/^states and provinces/i, "States"],
  [/^records to check/i, "To check"],
  [/^introduced far/i, "Introduced"],
  [/^records on gbif/i, "GBIF records"],
  [/^records without coord/i, "Without coordinates"],
  [/^family tree/i, "Family tree"],
  [/^its relatives/i, "Relatives"],
  [/^how it is tied to fresh water/i, "Ties to water"],
  [/^(how this .* reached science|its name through time)/i, "History"],
  [/^historical drawings/i, "Drawings"],
  [/^photos/i, "Photos"],
  [/^environmental profile/i, "Profile"],
  [/^names and classification/i, "Names"],
  [/^contributing datasets/i, "Datasets"],
  [/^about/i, "About"],
];

/** A short label for a section heading: a known one, else its first two words (at most 18 characters). */
export function shortHeading(text: string): string {
  const t = String(text || "").replace(/\s+/g, " ").trim().replace(/\s*\(.*$/, "");
  for (const [re, label] of SHORT) if (re.test(t)) return label;
  const two = t.split(" ").slice(0, 2).join(" ");
  return two.length > 18 ? `${two.slice(0, 17)}…` : two;
}

/** Links for the headings: the first heading of each label (a report repeating "About these numbers" gets one),
 * after an "Overview" link to the top. None when fewer than `min` sections: a short report needs no row. */
export function jumpLinks(headings: string[], min = 4): { index: number; label: string }[] {
  const seen = new Set<string>();
  const out: { index: number; label: string }[] = [];
  headings.forEach((h, index) => {
    const label = shortHeading(h);
    if (!label || seen.has(label)) return;
    seen.add(label);
    out.push({ index, label });
  });
  return out.length >= min ? [{ index: -1, label: "Overview" }, ...out] : [];
}

/** What a report is about, so switching to another report starts at its top (and a re-render of the same one does not). */
export function reportIdentity(r: any): string {
  if (!r) return "";
  const id = r.props?.hybas_id ?? r.row?.key ?? r.country?.code ?? r.key ?? r.code ?? (Array.isArray(r.codes) ? r.codes.join(",") : "");
  return `${r.kind || ""}:${id}`;
}
