// Stage 17 part 4: a Darwin Core Archive of the user's own checked localities, made in the browser,
// for publishing through an IPT or a GBIF-registered publisher. occurrence.txt (tab-separated,
// Darwin Core terms), meta.xml (how to read it) and eml.xml (GBIF metadata profile), zipped without
// compression. basinmap.org never uploads it. Unit-tested in tests/dwca.test.mts.

export interface DwcaOptions {
  title: string;
  creator: string; // person or organisation
  email: string; // optional; stays in the file only
  license: string; // cc0 | cc-by | cc-by-nc
  basisOfRecord: string; // HumanObservation | PreservedSpecimen | MaterialSample | MachineObservation | Occurrence
  idPrefix: string; // occurrenceID prefix when the list has no unique IDs
  generalise: number; // 0, 0.01 or 0.1 degrees
  description: string;
  mapTitle: string; // the map the basins came from
  version: string;
  created: string; // ISO date-time
}

export const LICENSES: any = {
  "cc0": { label: "CC0 1.0 (no rights reserved)", url: "http://creativecommons.org/publicdomain/zero/1.0/legalcode", name: "Public Domain (CC0 1.0)" },
  "cc-by": { label: "CC BY 4.0 (credit)", url: "http://creativecommons.org/licenses/by/4.0/legalcode", name: "Creative Commons Attribution (CC-BY) 4.0" },
  "cc-by-nc": { label: "CC BY-NC 4.0 (credit, non-commercial)", url: "http://creativecommons.org/licenses/by-nc/4.0/legalcode", name: "Creative Commons Attribution Non Commercial (CC-BY-NC) 4.0" },
};

export const BASIS_OPTIONS = ["HumanObservation", "PreservedSpecimen", "MaterialSample", "MachineObservation", "MaterialCitation", "Occurrence"];

const DWC = "http://rs.tdwg.org/dwc/terms/";
const DC = "http://purl.org/dc/terms/";

/** Column name -> term URI, in file order. */
export const OCCURRENCE_TERMS: string[][] = [
  ["occurrenceID", DWC], ["basisOfRecord", DWC], ["scientificName", DWC], ["verbatimIdentification", DWC],
  ["identificationRemarks", DWC], ["eventDate", DWC], ["verbatimEventDate", DWC], ["recordedBy", DWC],
  ["decimalLatitude", DWC], ["decimalLongitude", DWC], ["geodeticDatum", DWC], ["coordinateUncertaintyInMeters", DWC],
  ["coordinatePrecision", DWC], ["georeferenceRemarks", DWC], ["georeferenceProtocol", DWC], ["georeferenceSources", DWC],
  ["associatedReferences", DWC],
  ["dataGeneralizations", DWC], ["locality", DWC], ["catalogNumber", DWC], ["occurrenceRemarks", DWC],
  ["occurrenceStatus", DWC], ["license", DC], ["dynamicProperties", DWC],
];

/** ISO 8601 dates and ranges GBIF reads as eventDate; anything else goes to verbatimEventDate. */
export function isoDate(s: string): boolean {
  const one = "\\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\\d|3[01]))?)?";
  return new RegExp("^" + one + "(/" + one + ")?$").test(String(s || "").trim());
}

/** Rounded coordinate and the radius that rounding adds (metres, at the equator, rounded up). */
export function generalise(v: number, step: number): number {
  if (!step) return v;
  const k = Math.round(1 / step);
  return Math.round(v * k) / k;
}

function tsvCell(v: any): string {
  return String(v === null || v === undefined ? "" : v).replace(/[\t\r\n]+/g, " ").trim();
}

export interface DwcaBuild {
  occurrence: string;
  meta: string;
  eml: string;
  included: number;
  skipped: number; // rows without a species name
  bbox: number[] | null;
}

/**
 * The archive's three files. `rows` are accepted locality rows (localities.ts), `assign` their basins
 * by level, `matches` the name checks by cleaned name, `clean` the name cleaner.
 */
export function buildDwca(rows: any[], assign: any, matches: any, clean: any, o: DwcaOptions): DwcaBuild {
  const lic = LICENSES[o.license] || LICENSES["cc-by"];
  const ids = rows.map((r) => String(r.id || "").trim());
  const idsUnique = ids.every((x) => x) && new Set(ids).size === ids.length;
  const prefix = String(o.idPrefix || "basinmap-local").trim().replace(/\s+/g, "-") || "basinmap-local";
  const out: string[] = [OCCURRENCE_TERMS.map((t) => t[0]).join("\t")];
  let included = 0;
  let skipped = 0;
  let bbox: number[] | null = null;
  const uncertainty = o.generalise ? Math.ceil((o.generalise * 111320 * Math.SQRT2) / 2) : "";
  for (const r of rows) {
    const name = String(r.species || "").trim();
    if (!name) { skipped++; continue; }
    const cleaned = clean(name);
    const m = cleaned ? matches[cleaned] : null;
    const lat = generalise(Number(r.lat), o.generalise);
    const lon = generalise(Number(r.lon), o.generalise);
    bbox = bbox ? [Math.min(bbox[0], lon), Math.min(bbox[1], lat), Math.max(bbox[2], lon), Math.max(bbox[3], lat)] : [lon, lat, lon, lat];
    const georef: string[] = [];
    if (r.swapped) georef.push("latitude and longitude swapped by the compiler after checking");
    if (r.placed) {
      georef.push(`coordinates of the place with the same locality text on GBIF record ${r.placed.gbifID || "(unknown)"} (“${String(r.placed.text).slice(0, 160)}”), chosen by the compiler with basinmap.org's locality search; approximate`);
    } else if (r.edited) georef.push("coordinates corrected by the compiler after checking");
    const warn = (r.problems || []).filter((p: string) => !/^Same species/.test(p));
    if (warn.length) georef.push(warn.join("; "));
    const basins: any = {};
    const a = assign[r.n] || {};
    for (const k of Object.keys(a).sort()) basins[`hydrobasins_l${k}`] = a[k] ? a[k].hybas_id : null;
    const remarks = m && m.status && m.status !== "exact" && m.status !== "nolist" && m.status !== "blank"
      ? `basinmap.org name check against ${o.mapTitle} (${o.version}): ${m.note}` : "";
    const cells: any = {
      occurrenceID: idsUnique ? ids[rows.indexOf(r)] : `${prefix}:${r.n}`,
      basisOfRecord: BASIS_OPTIONS.indexOf(o.basisOfRecord) >= 0 ? o.basisOfRecord : "HumanObservation",
      scientificName: name,
      verbatimIdentification: name,
      identificationRemarks: remarks,
      eventDate: isoDate(r.date) ? String(r.date).trim() : "",
      verbatimEventDate: r.date && !isoDate(r.date) ? r.date : "",
      recordedBy: o.creator,
      decimalLatitude: lat,
      decimalLongitude: lon,
      geodeticDatum: "EPSG:4326",
      // 2026-12-12: the row's own uncertainty (e.g. from a published map) or the rounding's, whichever is larger
      coordinateUncertaintyInMeters: Math.max(Number(uncertainty) || 0, Number(r.uncertainty) || 0) || "",
      georeferenceProtocol: r.georef || "",
      georeferenceSources: r.georef && r.reference ? r.reference : "",
      associatedReferences: r.reference || "",
      coordinatePrecision: o.generalise || "",
      georeferenceRemarks: georef.join("; "),
      dataGeneralizations: o.generalise ? `Coordinates rounded to ${o.generalise} degrees before publishing` : "",
      locality: r.locality,
      catalogNumber: idsUnique ? "" : r.id,
      occurrenceRemarks: r.notes,
      occurrenceStatus: "present",
      license: lic.url,
      dynamicProperties: Object.keys(basins).length ? JSON.stringify(basins) : "",
    };
    out.push(OCCURRENCE_TERMS.map((t) => tsvCell(cells[t[0]])).join("\t"));
    included++;
  }
  return { occurrence: out.join("\n") + "\n", meta: metaXml(), eml: emlXml(o, bbox, included), included, skipped, bbox };
}

export function xmlEsc(v: any): string {
  return String(v === null || v === undefined ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .split(String.fromCharCode(34)).join("&quot;").split(String.fromCharCode(39)).join("&apos;");
}

export function metaXml(): string {
  const fields = OCCURRENCE_TERMS.map((t, i) => `    <field index="${i}" term="${t[1]}${t[0]}"/>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<archive xmlns="http://rs.tdwg.org/dwc/text/" metadata="eml.xml">
  <core encoding="UTF-8" fieldsTerminatedBy="\\t" linesTerminatedBy="\\n" fieldsEnclosedBy="" ignoreHeaderLines="1" rowType="http://rs.tdwg.org/dwc/terms/Occurrence">
    <files>
      <location>occurrence.txt</location>
    </files>
    <id index="0"/>
${fields}
  </core>
</archive>
`;
}

/** A club, museum, university and the like is written as an organisation, not split into names. */
export function isOrganisation(name: string): boolean {
  return /\b(society|association|club|museum|university|institute|institution|group|foundation|survey|department|agency|council|trust|aquarium|zoo|collection|lab|laboratory|centre|center|inc|ltd|llc|gmbh|e\.?\s?v)\b/i.test(String(name || ""));
}

function splitName(full: string): string[] {
  const parts = String(full || "").trim().split(/\s+/).filter((x) => x);
  if (parts.length < 2) return ["", parts[0] || ""];
  return [parts.slice(0, -1).join(" "), parts[parts.length - 1]];
}

export function emlXml(o: DwcaOptions, bbox: number[] | null, n: number): string {
  const lic = LICENSES[o.license] || LICENSES["cc-by"];
  const [given, sur] = splitName(o.creator);
  const email = o.email ? `<electronicMailAddress>${xmlEsc(o.email)}</electronicMailAddress>` : "";
  const party = isOrganisation(o.creator)
    ? `<organizationName>${xmlEsc(o.creator.trim())}</organizationName>${email}`
    : `<individualName>${given ? `<givenName>${xmlEsc(given)}</givenName>` : ""}<surName>${xmlEsc(sur || "Unknown")}</surName></individualName>${email}`;
  const date = String(o.created || "").slice(0, 10);
  const abstract = (o.description ? o.description + " " : "") +
    `${n} occurrence${n === 1 ? "" : "s"} compiled by ${o.creator || "the compiler"}. Coordinates were checked and each point was matched to HydroBASINS river basins with basinmap.org (${o.mapTitle}, release ${o.version}); basin IDs are in dynamicProperties.`;
  const cov = bbox ? `
    <coverage>
      <geographicCoverage>
        <geographicDescription>Bounding box of the occurrences${o.generalise ? ` (coordinates rounded to ${o.generalise} degrees)` : ""}</geographicDescription>
        <boundingCoordinates>
          <westBoundingCoordinate>${bbox[0]}</westBoundingCoordinate>
          <eastBoundingCoordinate>${bbox[2]}</eastBoundingCoordinate>
          <northBoundingCoordinate>${bbox[3]}</northBoundingCoordinate>
          <southBoundingCoordinate>${bbox[1]}</southBoundingCoordinate>
        </boundingCoordinates>
      </geographicCoverage>
    </coverage>` : "";
  return `<?xml version="1.0" encoding="UTF-8"?>
<eml:eml xmlns:eml="eml://ecoinformatics.org/eml-2.1.1" xmlns:dc="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:schemaLocation="eml://ecoinformatics.org/eml-2.1.1 http://rs.gbif.org/schema/eml-gbif-profile/1.1/eml.xsd"
  packageId="${xmlEsc(String(o.idPrefix || "basinmap-local"))}/${xmlEsc(date)}" system="http://gbif.org" scope="system" xml:lang="eng">
  <dataset>
    <title xml:lang="eng">${xmlEsc(o.title || "Occurrence list")}</title>
    <creator>${party}</creator>
    <metadataProvider>${party}</metadataProvider>
    <pubDate>${xmlEsc(date)}</pubDate>
    <language>eng</language>
    <abstract>
      <para>${xmlEsc(abstract)}</para>
    </abstract>
    <intellectualRights>
      <para>This work is licensed under a <ulink url="${lic.url}"><citetitle>${xmlEsc(lic.name)}</citetitle></ulink>.</para>
    </intellectualRights>${cov}
    <contact>${party}</contact>
  </dataset>
  <additionalMetadata>
    <metadata>
      <gbif>
        <dateStamp>${xmlEsc(o.created)}</dateStamp>
        <hierarchyLevel>dataset</hierarchyLevel>
      </gbif>
    </metadata>
  </additionalMetadata>
</eml:eml>
`;
}

// --- A zip file without compression (what a Darwin Core Archive needs) --------------------------

let crcTable: number[] = [];
function crc32(bytes: Uint8Array): number {
  if (!crcTable.length) {
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable.push(c >>> 0);
    }
  }
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** files: [name, text]. Returns the zip's bytes (stored, UTF-8 names, fixed timestamp of the given date). */
export function zipStore(files: string[][], when: Date): Uint8Array {
  const enc = new TextEncoder();
  const dosTime = ((when.getHours() << 11) | (when.getMinutes() << 5) | Math.floor(when.getSeconds() / 2)) & 0xffff;
  const dosDate = (((when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate()) & 0xffff;
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const [name, text] of files) {
    const nameB = enc.encode(name);
    const data = enc.encode(text);
    const crc = crc32(data);
    const local = new Uint8Array(30 + nameB.length);
    const dv = new DataView(local.buffer);
    dv.setUint32(0, 0x04034b50, true); dv.setUint16(4, 20, true); dv.setUint16(6, 0x0800, true); dv.setUint16(8, 0, true);
    dv.setUint16(10, dosTime, true); dv.setUint16(12, dosDate, true); dv.setUint32(14, crc, true);
    dv.setUint32(18, data.length, true); dv.setUint32(22, data.length, true); dv.setUint16(26, nameB.length, true); dv.setUint16(28, 0, true);
    local.set(nameB, 30);
    const cen = new Uint8Array(46 + nameB.length);
    const cv = new DataView(cen.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true); cv.setUint16(12, dosTime, true); cv.setUint16(14, dosDate, true); cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true); cv.setUint16(28, nameB.length, true);
    cv.setUint32(42, offset, true);
    cen.set(nameB, 46);
    chunks.push(local, data);
    central.push(cen);
    offset += local.length + data.length;
  }
  const cenSize = central.reduce((s, c) => s + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true);
  ev.setUint32(12, cenSize, true); ev.setUint32(16, offset, true);
  const all = [...chunks, ...central, end];
  const total = all.reduce((s, c) => s + c.length, 0);
  const out = new Uint8Array(total);
  let p = 0;
  for (const c of all) { out.set(c, p); p += c.length; }
  return out;
}
