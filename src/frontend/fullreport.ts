// Stage 12d: printable basin and country reports. Builds one self-contained HTML document that the app writes into a new tab.
// Pure: no DOM or window access, so it can be unit-tested; app.ts captures the map and opens the tab.
import { kindAndFamily } from "./fishkinds.ts";
import { parseCountryCodes } from "./countrymulti.ts";
import { BREAKDOWN_CSS, breakdownHtml } from "./breakdown.ts";

export interface ReportMetric {
  label: string;
  value: string;
}

export interface ReportSpecies {
  name: string;
  family: string;
  iucn: string;
  count: number;
  years: string;
  linksHtml: string; // already-escaped links built by the app
  url?: string; // 2026-12-13: basinmap's own species report for this species (absolute, so it works in a saved PDF)
  status?: string; // Stage 14: publisher statements of native/introduced status here ("" when none)
  origin?: string; // 2026-12-14: statusOf(est) for the breakdown bars (basin reports)
}

export interface ReportReading {
  label: string;
  display: string;
  note: string;
}

export interface ReportAppendix {
  basisOfRecord: Record<string, number>;
  datasets: { name: string; count: number }[];
  recordsWithoutSpecies: number;
  histogram: Record<string, number>;
}

export interface FullReport {
  kind: string; // "basin" or "country"
  title: string;
  subtitle: string;
  common?: string; // 2027-01-02: a species' everyday name, for the bar above the report
  generated: string; // YYYY-MM-DD
  release: string;
  doi: string;
  link: string; // reproducible link back to this report on basinmap.org
  mapImage: string; // PNG data URL of the map (with its key and legend), or ""
  mapCaption: string;
  contextImage?: string; // 2026-12-13: a wider view, the place among its surroundings
  contextCaption?: string;
  metrics: ReportMetric[];
  scope: string[];
  species: ReportSpecies[];
  climateHtml: string; // chart, table and seasons (already escaped), or ""
  climateSource: string;
  habitat: ReportReading[];
  context: ReportReading[];
  appendix: ReportAppendix | null;
  includeAppendix: boolean;
  sources: string[];
  kindLabel?: string; // 2026-12-12: overrides the "Country report" label (e.g. "State report")
  yearsLabel?: string; // 2026-12-12: heading of the species table's Years column ("By country" in countries reports)
  citation?: string; // 2026-12-11: one copyable citation (citation.ts), shown first under Sources
  citationFiles?: string; // 2026-12-14: BibTeX and RIS download links (trusted HTML from citeFilesHtml)
  notes: string[];
  comparison?: ReportComparison | null;
  tables?: ReportTable[]; // 2026-12-11: species reports (basins, countries)
  aka?: string; // 2026-12-13: species reports: synonyms ("Also known as …")
  originalDescription?: { text: string; url: string }; // 2026-12-14: where the species name was first published (COL)
  literature?: { name: string; url: string }[]; // 2026-12-14: species reports: BHL pages for the name and its synonyms
  climateTitle?: string; // 2026-12-13: heading of the climate section (species: the basin with most records)
  photos?: ReportPhoto[]; // 2026-12-13: species reports: a few licence-cleared photos, each credited
  photosNote?: string;
  taxonomy?: { rank: string; name: string; note: string; italic: boolean }[]; // 2026-12-13: species reports: ranked lineage
  taxonomySource?: string;
  profileHtml?: string; // 2026-12-13: species reports: range bars across its basins (already escaped), as on the species panel
  profileTitle?: string;
}
export interface ReportPhoto {
  src: string; // image URL (GBIF image cache)
  link: string; // the photo's or record's page
  credit: string; // photographer or rights holder
  licence: string; // "CC BY-NC 4.0"
  source: string; // dataset name
}
export interface ReportTable {
  title: string;
  columns: string[]; // the first is text, the rest are right-aligned numbers
  rows: string[][]; // plain text (escaped when written)
  links?: (string | undefined)[]; // 2026-12-13: per row, a link for the first cell (e.g. the basin's report)
  textColumns?: number; // 2026-12-13: how many leading columns are text (default 1); the rest are right-aligned
  note?: string;
}
function tableHtml(t: ReportTable): string {
  const tc = Math.max(1, Number(t.textColumns) || 1);
  return `<section><h2>${esc(t.title)}</h2>${t.rows.length ? `<table><thead><tr>${t.columns.map((c, i) => `<th${i >= tc ? ` class="num"` : ""}>${esc(c)}</th>`).join("")}</tr></thead><tbody>${t.rows
    .map((r, ri) => `<tr>${r.map((v, i) => `<td${i >= tc ? ` class="num"` : ""}>${!i && t.links && t.links[ri] ? `<a class="sp-link" href="${esc(t.links[ri])}">${esc(v)}</a>` : esc(v)}</td>`).join("")}</tr>`).join("")}</tbody></table>` : `<p class="muted">None.</p>`}
    ${t.note ? `<p class="meta">${esc(t.note)}</p>` : ""}</section>`;
}

export interface ReportComparison {
  reference: string; // pinned basin name
  rows: { label: string; a: string; b: string; diff: string }[];
  note?: string; // 2026-12-24: how alike the two lists of species are, in words
}

function comparisonHtml(c: ReportComparison, title: string): string {
  return `<section><h2>Compared with ${esc(c.reference)}</h2>
    <table><thead><tr><th></th><th>${esc(c.reference)} (reference)</th><th>${esc(title)}</th><th>Difference</th></tr></thead><tbody>${c.rows
      .map((r) => `<tr><td>${esc(r.label)}</td><td>${esc(r.a)}</td><td>${esc(r.b)}</td><td>${esc(r.diff)}</td></tr>`)
      .join("")}</tbody></table>
    ${c.note ? `<p>${esc(c.note)}</p>` : ""}
    <p class="meta">Difference = this basin minus the reference. Percentages differ in percentage points (pp); rock types are not subtracted; a missing value gives no difference.</p></section>`;
}

export function esc(v: unknown): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .split(String.fromCharCode(34)).join("&quot;")
    .split(String.fromCharCode(39)).join("&#39;");
}

const BASIS_LABELS: Record<string, string> = {
  HUMAN_OBSERVATION: "Human observation", MACHINE_OBSERVATION: "Machine observation", OBSERVATION: "Observation",
  OCCURRENCE: "Occurrence", PRESERVED_SPECIMEN: "Preserved specimen", MATERIAL_SAMPLE: "Material sample",
  MATERIAL_CITATION: "Material citation", LIVING_SPECIMEN: "Living specimen", FOSSIL_SPECIMEN: "Fossil specimen",
};

export function basisLabel(code: string): string {
  return BASIS_LABELS[code] || code.replace(/_/g, " ").toLowerCase();
}

/** File-name-safe slug for downloads. */
export function reportSlug(title: string, date: string): string {
  const s = title.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return `${(s || "report").slice(0, 60)}-${date}`;
}

const STYLE = `
  :root { --ink:#13293d; --muted:#4b6173; --rule:#d5e0e8; --accent:#0f6e5a; }
  * { box-sizing: border-box; }
  body { font: 11pt/1.45 -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: var(--ink); margin: 0; background: #f3f6f8; }
  .page { max-width: 190mm; margin: 0 auto; background: #fff; padding: 14mm 14mm 18mm; }
  .toolbar { position: sticky; top: 0; z-index: 2; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: center;
    background: #0b2538; color: #fff; padding: 8px 12px; font-size: 10pt; }
  .toolbar button, .toolbar a { font: inherit; background: #fff; color: #0b2538; border: 0; border-radius: 4px; padding: 5px 10px; cursor: pointer; text-decoration: none; }
  .toolbar label { display: inline-flex; gap: 5px; align-items: center; }
  h1 { font-size: 20pt; margin: 0 0 2px; line-height: 1.15; }
  h2 { font-size: 13pt; margin: 18px 0 6px; padding-bottom: 3px; border-bottom: 1px solid var(--rule); break-after: avoid; }
  .sub { color: var(--muted); margin: 0 0 10px; }
  .meta { font-size: 9pt; color: var(--muted); }
  .metrics { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin: 10px 0; }
  .metric { border: 1px solid var(--rule); border-radius: 4px; padding: 6px 8px; }
  .metric .l { font-size: 8pt; text-transform: uppercase; letter-spacing: .04em; color: var(--muted); }
  .metric .v { font-size: 14pt; font-weight: 600; }
  figure { margin: 8px 0; }
  figure img { width: 100%; height: auto; border: 1px solid var(--rule); display: block; }
  a.sp-link { color: #0b5cad; text-decoration: none; }
  /* 2026-12-13: the species panel's range bars (bar: middle half, whiskers: 10th to 90th percentile, line: median) */
  body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .profile .prof-row { margin: 7px 0; break-inside: avoid; page-break-inside: avoid; }
  .prof-label { font-size: 9.5pt; }
  .prof-label .muted { font-size: 8.5pt; }
  .prof-track { position: relative; height: 10px; background: #f1f5f9; border-radius: 5px; margin-top: 3px; }
  .prof-whisker { position: absolute; top: 4px; height: 2px; background: #94a3b8; }
  .prof-box { position: absolute; top: 1px; height: 8px; background: #93c5fd; border-radius: 3px; }
  .prof-median { position: absolute; top: -1px; width: 2px; height: 12px; background: #1e3a8a; margin-left: -1px; }
  .prof-ends { display: flex; justify-content: space-between; font-size: 8pt; color: var(--muted); }
  .prof-shares { list-style: none; margin: 3px 0 0; padding: 0; font-size: 8.5pt; }
  .prof-shares li { display: grid; grid-template-columns: 1.2fr 1fr 3em; gap: 8px; align-items: center; }
  .ps-bar { height: 8px; background: #f1f5f9; border-radius: 4px; overflow: hidden; } .ps-bar > span { display: block; height: 100%; background: #93c5fd; }
  .ps-pc { text-align: right; }
  .taxo-table { width: auto; min-width: 50%; }
  .taxo-table th { text-align: left; font-weight: 600; color: var(--muted); padding-right: 14px; width: 6em; }
  section.taxo { break-inside: avoid; page-break-inside: avoid; }
  .aka { margin: 2px 0 0; color: var(--muted); font-size: 9.5pt; }
  .photo-strip { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  figure.photo { margin: 0; }
  figure.photo img { width: 100%; height: 150px; object-fit: cover; border: 1px solid var(--rule); display: block; }
  figure.photo figcaption { font-size: 8pt; color: var(--muted); margin-top: 3px; }
  a.sp-link:hover { text-decoration: underline; }
  figcaption { font-size: 8.5pt; color: var(--muted); margin-top: 3px; }
  ul.scope { margin: 4px 0; padding-left: 18px; font-size: 9.5pt; }
  table { width: 100%; border-collapse: collapse; font-size: 9pt; }
  th, td { text-align: left; padding: 3px 5px; border-bottom: 1px solid var(--rule); vertical-align: top; }
  th { font-size: 8pt; text-transform: uppercase; letter-spacing: .03em; color: var(--muted); }
  td.num, th.num { text-align: right; font-variant-numeric: tabular-nums; }
  tr { break-inside: avoid; }
  .fam { color: var(--muted); font-size: 8pt; }
  .fam.est { color: #9a3412; }
  .iucn { display: inline-block; min-width: 22px; text-align: center; font-size: 7.5pt; font-weight: 700; border-radius: 3px; padding: 0 3px; background: #e5edf3; }
  .iucn-CR { background:#d81e05; color:#fff } .iucn-EN { background:#fc7f3f } .iucn-VU { background:#f9e814 }
  .iucn-NT { background:#cce226 } .iucn-LC { background:#60c659 } .iucn-DD { background:#d1d1c6 }
  .links a { margin-right: 6px; font-size: 8pt; }
  .readings dt { font-weight: 600; margin-top: 5px; }
  .readings dd { margin: 0 0 0 0; }
  .readings .note { display: block; color: var(--muted); font-size: 8.5pt; }
  .month-table { width: 100%; font-size: 8pt; }
  .month-table th, .month-table td { text-align: right; padding: 2px 3px; }
  .month-table tbody th { text-align: left; }
  .climate svg { max-width: 100%; height: auto; }
  .legend-line { font-size: 8.5pt; color: var(--muted); }
  .legend-swatch { display: inline-block; width: 10px; height: 10px; margin: 0 4px 0 8px; vertical-align: -1px; }
  .hist { display: flex; align-items: flex-end; gap: 1px; height: 60px; border-bottom: 1px solid var(--rule); }
  .hist span { flex: 1; background: #5b8db8; min-height: 1px; }
  .hist-axis { display: flex; justify-content: space-between; font-size: 8pt; color: var(--muted); }
  .sources li, .notes li { font-size: 8.5pt; margin-bottom: 2px; }
  a, p, li, td, figcaption { overflow-wrap: anywhere; } /* 2026-12-13: long links wrap instead of running off the page */
  pre.cite { white-space: pre-wrap; overflow-wrap: anywhere; word-break: break-word; max-width: 100%; font: 8.5pt/1.35 ui-monospace, Menlo, monospace; background: #f6f8fa; border: 1px solid #d8dee4; border-radius: 4px; padding: 6px 8px; margin: 2px 0 8px; }
  .muted { color: var(--muted); }
  a { color: #0b5cad; }
  @page { size: A4; margin: 12mm; }
  @media print {
    .no-print { display: none !important; }
    body { background: #fff; font-size: 10pt; }
    .toolbar { display: none; }
    .page { max-width: none; padding: 0; }
    a { color: inherit; text-decoration: none; }
    .links { display: none; }
    h2 { break-after: avoid; }
    section { break-inside: auto; }
    /* 2026-12-13: a map picture is taller than an A4 page at full width, so it was sliced across two pages.
       Cap it to fit one page with its caption, keep each figure, chart and table row whole, and keep a
       heading with what follows it. Species names stay blue in print: they link to basinmap's species reports. */
    figure { display: block; break-inside: avoid; page-break-inside: avoid; }
    figure img { width: auto; max-width: 100%; max-height: 205mm; object-fit: contain; margin: 0 auto; }
    figcaption { break-before: avoid; page-break-before: avoid; }
    h2 { page-break-after: avoid; }
    .climate svg, .climate table, .hist, tr { break-inside: avoid; page-break-inside: avoid; }
    a.sp-link { color: #0b5cad; }
    figure.photo img { height: 42mm; max-height: none; width: 100%; object-fit: cover; }
    .photo-strip { display: grid; break-inside: avoid; page-break-inside: avoid; }
  }
`;

function speciesTable(rows: ReportSpecies[], withYears: boolean, yearsLabel: string): string {
  if (!rows.length) return `<p class="muted">No species-level records.</p>`;
  return `<table><thead><tr><th>#</th><th>Species</th><th>IUCN</th><th class="num">Records</th>${withYears ? `<th class="num">${esc(yearsLabel)}</th>` : ""}<th class="links">Links</th></tr></thead><tbody>${rows
    .map((sp, i) => `<tr><td class="num">${i + 1}</td><td>${sp.url ? `<a class="sp-link" href="${esc(sp.url)}"><em>${esc(sp.name)}</em></a>` : `<em>${esc(sp.name)}</em>`}${sp.family ? `<div class="fam">${esc(kindAndFamily(sp.name, sp.family))}</div>` : ""}${sp.status ? `<div class="fam est">${esc(sp.status)}</div>` : ""}</td>
      <td><span class="iucn iucn-${esc(sp.iucn || "NE")}">${esc(sp.iucn || "NE")}</span></td>
      <td class="num">${esc(Number(sp.count || 0).toLocaleString("en-US"))}</td>${withYears ? `<td class="num">${esc(sp.years || "–")}</td>` : ""}
      <td class="links">${sp.linksHtml || ""}</td></tr>`)
    .join("")}</tbody></table>`;
}

function readingsList(rows: ReportReading[]): string {
  return `<dl class="readings">${rows
    .map((r) => `<dt>${esc(r.label)}: <span style="font-weight:400">${esc(r.display)}</span></dt><dd>${r.note ? `<span class="note">${esc(r.note)}</span>` : ""}</dd>`)
    .join("")}</dl>`;
}

function appendixHtml(a: ReportAppendix): string {
  const basis = Object.entries(a.basisOfRecord || {}).sort((x, y) => y[1] - x[1]);
  const years = Object.keys(a.histogram || {}).sort();
  const max = Math.max(1, ...years.map((y) => Number(a.histogram[y]) || 0));
  const hist = years.length
    ? `<div class="hist" role="img" aria-label="Records per year, ${esc(years[0])} to ${esc(years[years.length - 1])}">${years
        .map((y) => `<span title="${esc(y)}: ${esc(a.histogram[y])}" style="height:${Math.max(2, Math.round(((Number(a.histogram[y]) || 0) / max) * 100))}%"></span>`)
        .join("")}</div><div class="hist-axis"><span>${esc(years[0])}</span><span>${esc(years[years.length - 1])}</span></div>`
    : "";
  return `<section><h2>Appendix: the records behind this report</h2>
    ${basis.length ? `<h3 style="font-size:10.5pt;margin:8px 0 4px">Kind of record</h3><table><tbody>${basis
      .map(([k, v]) => `<tr><td>${esc(basisLabel(k))}</td><td class="num">${esc(Number(v).toLocaleString("en-US"))}</td></tr>`)
      .join("")}</tbody></table>` : ""}
    ${a.recordsWithoutSpecies ? `<p class="meta">${esc(Number(a.recordsWithoutSpecies).toLocaleString("en-US"))} records were identified only above species rank and are counted as records, not species.</p>` : ""}
    ${hist ? `<h3 style="font-size:10.5pt;margin:10px 0 4px">Records per year</h3>${hist}` : ""}
    ${a.datasets.length ? `<h3 style="font-size:10.5pt;margin:10px 0 4px">Contributing datasets (${esc(a.datasets.length)})</h3><table><tbody>${a.datasets
      .map((d) => `<tr><td>${esc(d.name)}</td><td class="num">${esc(Number(d.count).toLocaleString("en-US"))}</td></tr>`)
      .join("")}</tbody></table>` : ""}
    <p class="meta">Individual record coordinates are in the GBIF download cited below; this release publishes them as map tiles only.</p>
  </section>`;
}

/** 2026-12-13: the species' ranked lineage, a small static table kept together near the top. */
function taxonomyHtml(r: FullReport): string {
  const t = (r.taxonomy || []).filter((x) => x && x.name);
  if (t.length < 2) return "";
  return `<section class="taxo"><h2>Taxonomy</h2><table class="taxo-table"><tbody>${t
    .map((x) => `<tr><th scope="row">${esc(x.rank)}</th><td>${x.italic ? `<em>${esc(x.name)}</em>` : esc(x.name)}${x.note ? ` <span class="muted">${esc(x.note)}</span>` : ""}</td></tr>`).join("")}</tbody></table>
    ${r.taxonomySource ? `<p class="meta">${esc(r.taxonomySource)}</p>` : ""}</section>`;
}

function tablesHtml(r: FullReport): string {
  return (r.tables || []).map((t) => tableHtml(t)).join("");
}

/** Climate, then conditions (range bars) or habitat readings. Species reports put these before their tables. */
function envHtml(r: FullReport): string {
  const climate = r.climateHtml ? `<section class="climate"><h2>${esc(r.climateTitle || "Climate through the year")}</h2>${r.climateHtml}<p class="meta">${esc(r.climateSource)}</p></section>` : "";
  const cond = r.profileHtml ? `<section class="profile"><h2>${esc(r.profileTitle || "Where it has been recorded: conditions")}</h2>${r.profileHtml}</section>`
    : r.habitat.length ? `<section><h2>Habitat readings</h2>${readingsList(r.habitat)}</section>` : "";
  return r.kind === "species" ? cond + climate : climate + cond;
}

/** 2026-12-13: a strip of credited photos (species reports). */
function photosHtml(r: FullReport): string {
  const ph = (r.photos || []).filter((p) => p && p.src);
  if (!ph.length) return "";
  return `<section class="photos"><h2>Photos</h2><div class="photo-strip">${ph
    .map((p) => `<figure class="photo"><a href="${esc(p.link)}"><img src="${esc(p.src)}" alt="${esc(r.title)}, photo by ${esc(p.credit || "unknown")}" /></a>
      <figcaption>${esc(p.credit || "Photographer not stated")} · ${esc(p.licence)}${p.source ? ` · ${esc(p.source)}` : ""}</figcaption></figure>`)
    .join("")}</div>${r.photosNote ? `<p class="meta">${esc(r.photosNote)}</p>` : ""}</section>`;
}

/** The whole report as one HTML document (toolbar buttons are wired by the opener). */
export function fullReportHtml(r: FullReport): string {
  const withYears = r.species.some((s) => Boolean(s.years));
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(r.title)} · basinmap.org report</title><style>${STYLE}${BREAKDOWN_CSS}</style></head><body>
<div class="toolbar" role="toolbar" aria-label="Report actions">
  <button type="button" id="fr-print">Print or save as PDF</button>
  ${r.mapImage ? `<button type="button" id="fr-png">Download map (PNG)</button>` : ""}
  <button type="button" id="fr-html">Download report (HTML)</button>
  ${r.citation ? `<button type="button" id="fr-cite">Copy citation</button><span id="fr-cite-status" class="muted" aria-live="polite"></span>` : ""}
  ${r.appendix ? `<label><input type="checkbox" id="fr-appendix"${r.includeAppendix ? " checked" : ""} /> Include appendix</label>` : ""}
  ${r.link ? `<a href="${esc(r.link)}" target="_blank" rel="noopener">Open on basinmap.org</a>` : ""}
</div>
<main class="page">
  <header>
    <div class="meta">basinmap.org · ${esc(r.kindLabel ? r.kindLabel : r.kind === "country" ? "Country report" : r.kind === "countries" ? "Countries report" : r.kind === "species" ? "Species report" : "Basin report")} · release ${esc(r.release)} · ${esc(r.generated)}</div>
    <h1>${esc(r.title)}</h1>
    <p class="sub">${esc(r.subtitle)}</p>
    ${r.aka ? `<p class="aka">${esc(r.aka)}</p>` : ""}
  </header>
  ${taxonomyHtml(r)}
  <div class="metrics">${r.metrics.map((m) => `<div class="metric"><div class="l">${esc(m.label)}</div><div class="v">${esc(m.value)}</div></div>`).join("")}</div>
  ${r.mapImage ? `<figure><img src="${esc(r.mapImage)}" alt="${esc(r.mapCaption)}" /><figcaption>${esc(r.mapCaption)}</figcaption></figure>` : ""}
  ${r.contextImage ? `<figure class="context"><img src="${esc(r.contextImage)}" alt="${esc(r.contextCaption || "")}" /><figcaption>${esc(r.contextCaption || "")}</figcaption></figure>` : ""}
  ${r.scope.length ? `<section><h2>What this report covers</h2><ul class="scope">${r.scope.map((s) => `<li>${esc(s)}</li>`).join("")}</ul></section>` : ""}
  ${r.kind === "species" ? "" : `<section><h2>Species (${esc(r.species.length)})</h2>${r.species.some((sp) => sp.origin !== undefined) ? breakdownHtml(r.species.map((sp) => ({ iucn: sp.iucn, origin: sp.origin || "" })), esc) : ""}${speciesTable(r.species, withYears, r.yearsLabel || "Years")}</section>`}
  ${r.kind === "species" ? `${photosHtml(r)}${envHtml(r)}${tablesHtml(r)}` : `${tablesHtml(r)}${photosHtml(r)}${envHtml(r)}`}
  ${r.context.length ? `<section><h2>Other basin values</h2>${readingsList(r.context)}</section>` : ""}
  ${r.comparison && r.comparison.rows.length ? comparisonHtml(r.comparison, r.title) : ""}
  ${r.appendix ? `<div id="fr-appendix-body"${r.includeAppendix ? "" : ` style="display:none"`}>${appendixHtml(r.appendix)}</div>` : ""}
  ${r.notes.length ? `<section><h2>How to read this report</h2><ul class="notes">${r.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul></section>` : ""}
  ${r.originalDescription ? `<section><h2>Original description</h2><p>${esc(r.originalDescription.text || "Where the name was first published:")}${r.originalDescription.url ? ` <a href="${esc(r.originalDescription.url)}">${esc(r.originalDescription.url)}</a>` : ""}</p><p class="meta">From the Catalogue of Life (where the accepted name was first published).</p></section>` : ""}
  ${r.literature && r.literature.length ? `<section><h2>Literature</h2><p class="meta">Books and articles that mention ${r.literature.length > 1 ? "the name or its synonyms" : "the name"}, in the Biodiversity Heritage Library (found by name in scanned text, so some pages only mention it in passing):</p><ul class="sources">${r.literature.map((l) => `<li><em>${esc(l.name)}</em>: <a href="${esc(l.url)}">${esc(l.url)}</a></li>`).join("")}</ul></section>` : ""}
  <section><h2>Sources and citation</h2>${r.citation ? `<p class="meta"><strong>Cite this report as:</strong></p><pre class="cite">${esc(r.citation)}</pre>${r.citationFiles ? `<p class="meta no-print">${r.citationFiles}</p>` : ""}` : ""}<ul class="sources">${r.sources.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>
    ${r.doi ? `<p class="meta">Cite the occurrence data as: GBIF.org, occurrence download <a href="https://doi.org/${esc(r.doi)}">doi:${esc(r.doi)}</a>.</p>` : ""}
    ${r.link ? `<p class="meta">This report: <a href="${esc(r.link)}">${esc(r.link)}</a></p>` : ""}
  </section>
</main></body></html>`;
}

/** Reproducible link to a report on basinmap.org (opens the map and the report). */
export function reportLink(base: string, params: Record<string, string>): string {
  const q = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join("&");
  return q ? `${base}?${q}` : base;
}

/** Parse ?report=... from a page address; null when absent or malformed. */
export function parseReportLink(search: string): { kind: string; id: string; level: string; shard: string } | null {
  const p = new URLSearchParams(search);
  const kind = p.get("report") || "";
  if (kind === "basin") {
    const id = p.get("basin") || "";
    const shard = p.get("shard") || "";
    if (!/^\d{6,12}$/.test(id) || !/^[a-z0-9_]+\/[0-9]{6,12}\.json$/.test(shard)) return null;
    return { kind, id, level: (p.get("level") || "").replace(/[^0-9]/g, "").slice(0, 2), shard };
  }
  if (kind === "species") {
    const key = p.get("species") || "";
    if (!/^[A-Za-z0-9]{1,24}$/.test(key)) return null;
    return { kind, id: key, level: "", shard: "" };
  }
  if (kind === "maps") return { kind, id: "maps", level: "", shard: "" }; // 2026-12-12: the all-maps overview
  if (kind === "countries") {
    const codes = parseCountryCodes(p.get("countries") || "");
    if (!codes.length) return null;
    return { kind, id: codes.join(","), level: "", shard: "" };
  }
  if (kind === "country") {
    const code = (p.get("country") || "").toUpperCase();
    if (!/^([A-Z]{2}|UNKNOWN|[A-Z0-9]{2,3}-[A-Z0-9]{1,6})$/.test(code)) return null; // 2026-12-12: or a state code
    return { kind, id: code === "UNKNOWN" ? "unknown" : code, level: "", shard: "" };
  }
  return null;
}
