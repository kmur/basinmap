// 2026-12-11: one copyable citation for a map view or report: basinmap.org with the map, release and link,
// then the data it rests on, each as its authors ask to be cited. Everything comes from the release manifest
// (GBIF's own download citation, the Catalogue of Life version and DOI, BasinATLAS and coastline sources).

import { BUILD_ID } from "./buildid.ts";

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

/** 2026-12-27: the citation of all fishes together, which stands on every map's download and not on the open map's alone. */
export function citationOfAll(manifest: any, maps: number, link: string, today: string): string {
  return [`basinmap.org (${today.slice(0, 4)}). Freshwater fishes by river basin, all ${maps} maps together.${link ? ` ${link}` : ""} Accessed ${today}.`,
    "Occurrence data: GBIF.org occurrence downloads, one for each map. Their DOIs: https://basinmap.org/?report=maps",
    `River basins: ${HYDROBASINS}`, ...(manifest?.environment ? [`Basin environment: ${BASINATLAS}`] : []), "Names: Catalogue of Life"].join("\n");
}

// 2026-12-14: the same citation as BibTeX and RIS, for Zotero, Mendeley, EndNote and LaTeX. One entry per source:
// the basinmap.org release (dataset), the GBIF download (dataset with DOI), HydroBASINS and BasinATLAS (articles),
// and the Catalogue of Life version. Built from the same manifest fields as citationText.

interface CiteEntry {
  key: string;
  type: "dataset" | "article";
  authors: string[]; // "Family, Given" or an organisation
  year: string;
  title: string;
  journal?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  publisher?: string;
  version?: string;
  doi?: string;
  url?: string;
  accessed?: string;
  note?: string;
}

function citeEntries(manifest: any, mapTitle: string, link: string, today: string): CiteEntry[] {
  const m = manifest || {};
  const p = m.provenance || {};
  const year = str(m.generated_at).slice(0, 4) || today.slice(0, 4);
  const version = str(m.current_version);
  const out: CiteEntry[] = [];
  out.push({ key: `basinmap${year}${version.replace(/[^A-Za-z0-9]/g, "")}`, type: "dataset", authors: ["basinmap.org"], year,
    title: `${str(mapTitle) || "Freshwater species by river basin"}, release ${version}`, publisher: "basinmap.org", version,
    url: link || "https://basinmap.org/", accessed: today });
  const doi = str(p.gbif_doi);
  if (doi) {
    const created = str(p.gbif_download_created).slice(0, 10);
    out.push({ key: `gbif${doi.replace(/[^A-Za-z0-9]/g, "")}`, type: "dataset", authors: ["GBIF.org"], year: created.slice(0, 4) || year,
      title: "GBIF Occurrence Download", publisher: "GBIF.org", doi, url: `https://doi.org/${doi}`,
      note: created ? `Download of ${created}` : undefined });
  }
  out.push({ key: "lehner2013hydrobasins", type: "article", authors: ["Lehner, Bernhard", "Grill, Günther"], year: "2013",
    title: "Global river hydrography and network routing: baseline data and new approaches to study the world's large river systems",
    journal: "Hydrological Processes", volume: "27", issue: "15", pages: "2171-2186", doi: "10.1002/hyp.9740", note: "HydroBASINS v1c" });
  if (m.environment) {
    out.push({ key: "linke2019basinatlas", type: "article", authors: ["Linke, Simon", "Lehner, Bernhard", "Ouellet Dallaire, Camille", "others"], year: "2019",
      title: "Global hydro-environmental sub-basin and river reach characteristics at high spatial resolution",
      journal: "Scientific Data", volume: "6", pages: "283", doi: "10.1038/s41597-019-0300-6", note: "BasinATLAS v1.0" });
  }
  const tax = p.taxonomy || {};
  if (str(tax.source)) {
    out.push({ key: `col${str(tax.source).replace(/[^0-9]/g, "").slice(0, 8) || year}`, type: "dataset", authors: ["Catalogue of Life"],
      year: (/\b(19|20)\d{2}\b/.exec(str(tax.source)) || [year])[0], title: str(tax.source), publisher: "Catalogue of Life",
      doi: str(tax.source_doi) || undefined, url: str(tax.source_doi) ? `https://doi.org/${str(tax.source_doi)}` : undefined });
  }
  return out;
}

function bibEscape(s: string): string {
  return s.replace(/\\/g, "\\textbackslash{}").replace(/([{}&%$#_])/g, "\\$1");
}

/** The citation as BibTeX (@misc for datasets, @article for papers). Organisations are braced so they are not split. */
export function citationBibtex(manifest: any, mapTitle: string, link: string, today: string): string {
  return citeEntries(manifest, mapTitle, link, today).map((e) => {
    const author = e.authors.map((a) => (a.includes(",") ? bibEscape(a) : `{${bibEscape(a)}}`)).join(" and ").replace(" and {others}", " and others");
    const f: [string, string | undefined][] = [
      ["author", author], ["title", `{${bibEscape(e.title)}}`], ["year", e.year],
      ["journal", e.journal && bibEscape(e.journal)], ["volume", e.volume], ["number", e.issue], ["pages", e.pages && e.pages.replace("-", "--")],
      ["publisher", e.publisher && bibEscape(e.publisher)], ["version", e.version], ["doi", e.doi], ["url", e.url],
      ["urldate", e.accessed], ["note", e.note && bibEscape(e.note)],
    ];
    const body = f.filter(([, v]) => v).map(([k, v]) => `  ${k} = {${v}}`).join(",\n");
    return `@${e.type === "article" ? "article" : "misc"}{${e.key},\n${body}\n}`;
  }).join("\n\n") + "\n";
}

/** The citation as RIS (DATA for datasets, JOUR for papers), one record per source. */
export function citationRis(manifest: any, mapTitle: string, link: string, today: string): string {
  return citeEntries(manifest, mapTitle, link, today).map((e) => {
    const lines: string[] = [`TY  - ${e.type === "article" ? "JOUR" : "DATA"}`];
    for (const a of e.authors) lines.push(`AU  - ${a === "others" ? "et al." : a}`);
    lines.push(`TI  - ${e.title}`, `PY  - ${e.year}`);
    if (e.journal) lines.push(`JO  - ${e.journal}`);
    if (e.volume) lines.push(`VL  - ${e.volume}`);
    if (e.issue) lines.push(`IS  - ${e.issue}`);
    if (e.pages) { const [sp, ep] = e.pages.split("-"); lines.push(`SP  - ${sp}`); if (ep) lines.push(`EP  - ${ep}`); }
    if (e.publisher) lines.push(`PB  - ${e.publisher}`);
    if (e.version) lines.push(`ET  - ${e.version}`);
    if (e.doi) lines.push(`DO  - ${e.doi}`);
    if (e.url) lines.push(`UR  - ${e.url}`);
    if (e.accessed) lines.push(`Y2  - ${e.accessed}`);
    if (e.note) lines.push(`N1  - ${e.note}`);
    lines.push("ER  - ");
    return lines.join("\r\n");
  }).join("\r\n\r\n") + "\r\n";
}

/** 2026-12-26: what a table stands on, as "# " lines under it: made where and when, which release, with which settings, and
 *  what to cite. A table that goes from hand to hand keeps them. */
export function csvSource(manifest: any, mapTitle: string, link: string, today: string, settings: string[] = []): string {
  const lines = [...settings.map(str).filter(Boolean).map((s) => `Settings: ${s}`), `Site build: ${BUILD_ID}`, "Cite:", ...citationText(manifest, mapTitle, link, today).split("\n")];
  return `${lines.map((l) => `# ${l.replace(/\s+/g, " ").trim()}`).join("\n")}\n`;
}
