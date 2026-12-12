// 2026-12-11: one copyable citation for a map view or report: basinmap.org with the map, release and link,
// then the data it rests on, each as its authors ask to be cited. Everything comes from the release manifest
// (GBIF's own download citation, the Catalogue of Life version and DOI, BasinATLAS and coastline sources).

function str(v: any): string {
  return v === undefined || v === null ? "" : String(v).trim();
}

/** GBIF's recommended citation for the download, from the manifest; built from the DOI when absent. */
export function gbifCitation(manifest: any): string {
  const p = (manifest && manifest.provenance) || {};
  const listed = Array.isArray(p.citations) ? p.citations.find((c: any) => c && str(c.citation)) : null;
  if (listed) return str(listed.citation);
  const doi = str(p.gbif_doi);
  if (!doi) return "";
  const created = str(p.gbif_download_created).slice(0, 10);
  let when = "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(created)) {
    const d = new Date(created + "T00:00:00Z");
    when = ` (${d.getUTCDate()} ${d.toLocaleString("en-GB", { month: "long", timeZone: "UTC" })} ${d.getUTCFullYear()})`;
  }
  return `GBIF.org${when} GBIF Occurrence Download https://doi.org/${doi}`;
}

const HYDROBASINS = "Lehner, B. & Grill, G. (2013). Global river hydrography and network routing: baseline data and new "
  + "approaches to study the world's large river systems. Hydrological Processes 27(15): 2171-2186. "
  + "https://doi.org/10.1002/hyp.9740 (HydroBASINS v1c)";
const BASINATLAS = "Linke, S., Lehner, B., Ouellet Dallaire, C. et al. (2019). Global hydro-environmental sub-basin and river "
  + "reach characteristics at high spatial resolution. Scientific Data 6: 283. https://doi.org/10.1038/s41597-019-0300-6 "
  + "(BasinATLAS v1.0)";

/** The citation as plain text, one source per line. ``today`` is "YYYY-MM-DD" (the access date). */
export function citationText(manifest: any, mapTitle: string, link: string, today: string): string {
  const m = manifest || {};
  const p = m.provenance || {};
  const year = str(m.generated_at).slice(0, 4) || today.slice(0, 4);
  const title = str(mapTitle) || "Freshwater species by river basin";
  const lines: string[] = [];
  lines.push(`basinmap.org (${year}). ${title}, release ${str(m.current_version)}.${link ? ` ${link}` : ""} Accessed ${today}.`);
  const gbif = gbifCitation(m);
  if (gbif) lines.push(`Occurrence data: ${gbif}`);
  lines.push(`River basins: ${HYDROBASINS}`);
  if (m.environment) lines.push(`Basin environment: ${BASINATLAS}`);
  const tax = p.taxonomy || {};
  if (str(tax.source)) lines.push(`Names: ${str(tax.source)}${str(tax.source_doi) ? `. https://doi.org/${str(tax.source_doi)}` : ""}`);
  const land = p.landmask || {};
  if (str(land.citation)) lines.push(`Coastline: ${str(land.citation)}`);
  return lines.join("\n");
}
