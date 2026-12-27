// 2026-12-11: photos attached to GBIF occurrence records, shown with their own licence and credit.
// Photos stay their creators' and publishers'. Every image on GBIF has its own licence, which may
// differ from the record's, so each one is judged here on its own:
//   * shown as a thumbnail: CC0, Public Domain Mark, CC BY, CC BY-SA, CC BY-NC, CC BY-NC-SA, with the
//     creator (or rights holder) named, except CC0 / public domain which need no credit;
//   * link only: no-derivatives licences (a resized thumbnail could count as an adaptation), all rights
//     reserved, licences we cannot read, or no one to credit;
//   * in an embedded map (another site's page) non-commercial photos are links only, since we cannot
//     know that the host site is non-commercial.
// Thumbnails come from GBIF's image cache (resized copies GBIF serves for display), never the original
// file; captions say "resized by GBIF". Unit-tested in tests/photos.test.mts.

export interface PhotoLicence {
  code: string; // cc0, pdm, by, by-sa, by-nc, by-nc-sa, by-nd, by-nc-nd, reserved, unknown
  name: string; // "CC BY-NC 4.0"
  url: string; // the licence deed, "" when unknown
  display: boolean; // a thumbnail may be shown (outside embeds)
  commercial: boolean; // commercial use allowed
}

export interface Photo {
  occurrenceKey: string;
  identifier: string;
  thumb: string; // GBIF image cache, 200 px wide
  link: string; // the photo's own page (references) or the GBIF record
  creator: string;
  rightsHolder: string;
  licence: PhotoLicence;
  dataset: string;
  origin: string; // "Wild specimen", "Museum specimen", "Captive or cultivated", or "" when the record does not say
  document: boolean; // a page of a register, a label or an X-ray rather than the animal as it looks
  show: boolean; // thumbnail allowed in this context
  reason: string; // why not, when not shown
  sheet?: { large: string; again: string; alt: string; caption: string; w: number; h: number }; // a historical drawing (drawings.ts), not a photo: its full-size picture and ready caption
}

const CC_NAMES: Record<string, string> = {
  by: "CC BY", "by-sa": "CC BY-SA", "by-nc": "CC BY-NC", "by-nc-sa": "CC BY-NC-SA", "by-nd": "CC BY-ND", "by-nc-nd": "CC BY-NC-ND",
};

/** Read a licence given as a URL ("http://creativecommons.org/licenses/by-nc/4.0/"), an enum ("CC_BY_NC_4_0") or text. */
export function photoLicence(raw: any): PhotoLicence {
  const s = String(raw || "").trim().toLowerCase();
  const none = (code: string, name: string): PhotoLicence => ({ code, name, url: "", display: false, commercial: false });
  if (!s) return none("unknown", "licence not stated");
  if (/all rights reserved|©|\(c\)|copyright/.test(s) && !/creativecommons|cc[ _-]?by|cc0/.test(s)) return none("reserved", "all rights reserved");
  if (/publicdomain\/zero|cc0|cc[ _-]?zero/.test(s)) {
    return { code: "cc0", name: "CC0 1.0", url: "https://creativecommons.org/publicdomain/zero/1.0/", display: true, commercial: true };
  }
  if (/publicdomain\/mark|public domain mark/.test(s)) {
    return { code: "pdm", name: "Public Domain Mark", url: "https://creativecommons.org/publicdomain/mark/1.0/", display: true, commercial: true };
  }
  const norm = s.replace(/_/g, "-").replace(/\s+/g, "-");
  const m = /licenses\/(by(?:-nc)?(?:-sa|-nd)?)\/(\d\.\d)/.exec(norm) || /(?:^|[^a-z])cc-(by(?:-nc)?(?:-sa|-nd)?)(?:-(\d)-?(\d))?(?:[^a-z]|$)/.exec(norm);
  if (!m) return none("unknown", "licence not recognised");
  const code = m[1];
  const version = m[3] !== undefined ? `${m[2]}.${m[3]}` : m[2] && m[2].includes(".") ? m[2] : "4.0";
  if (!CC_NAMES[code]) return none("unknown", "licence not recognised");
  return {
    code,
    name: `${CC_NAMES[code]} ${version}`,
    url: `https://creativecommons.org/licenses/${code}/${version}/`,
    display: !code.includes("nd"),
    commercial: !code.includes("nc"),
  };
}

// --- MD5 (RFC 1321), for GBIF image cache addresses ---------------------------------------------

function utf8(text: string): number[] {
  const out: number[] = [];
  const bytes = new TextEncoder().encode(text);
  for (let i = 0; i < bytes.length; i++) out.push(bytes[i]);
  return out;
}

export function md5(text: string): string {
  const S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
  const K: number[] = [];
  for (let i = 0; i < 64; i++) K.push(Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0);
  const msg = utf8(text);
  const bitLen = msg.length * 8;
  msg.push(0x80);
  while (msg.length % 64 !== 56) msg.push(0);
  for (let i = 0; i < 8; i++) msg.push(i < 4 ? (bitLen >>> (8 * i)) & 0xff : Math.floor(bitLen / 4294967296) >>> (8 * (i - 4)) & 0xff);
  let a0 = 0x67452301, b0 = 0xefcdab89 | 0, c0 = 0x98badcfe | 0, d0 = 0x10325476;
  for (let off = 0; off < msg.length; off += 64) {
    const M: number[] = [];
    for (let i = 0; i < 16; i++) {
      const j = off + i * 4;
      M.push(msg[j] | (msg[j + 1] << 8) | (msg[j + 2] << 16) | (msg[j + 3] << 24));
    }
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F = 0, g = 0;
      if (i < 16) { F = (B & C) | (~B & D); g = i; }
      else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
      else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7 * i) % 16; }
      const tmp = D;
      D = C;
      C = B;
      const sum = (A + F + K[i] + M[g]) | 0;
      B = (B + ((sum << S[i]) | (sum >>> (32 - S[i])))) | 0;
      A = tmp;
    }
    a0 = (a0 + A) | 0; b0 = (b0 + B) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0;
  }
  let hex = "";
  for (const w of [a0, b0, c0, d0]) for (let i = 0; i < 4; i++) hex += ((w >>> (8 * i)) & 0xff).toString(16).padStart(2, "0");
  return hex;
}

/** GBIF's resized copy of an occurrence image (https://techdocs.gbif.org/en/openapi/images). */
export function gbifImageCacheUrl(occurrenceKey: any, identifier: string, size = "200x"): string {
  return `https://api.gbif.org/v1/image/cache/${size}/occurrence/${encodeURIComponent(String(occurrenceKey))}/media/${md5(identifier)}`;
}

function clean(v: any, max = 120): string {
  return String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

function httpUrl(v: any): string {
  const s = String(v || "").trim();
  if (!/^https?:\/\/\S+$/i.test(s)) return "";
  const bad = [34, 39, 60, 62, 96].map((c) => String.fromCharCode(c)); // quote marks, angle brackets, backtick
  return bad.some((c) => s.includes(c)) ? "" : s;
}

const NOT_THE_ANIMAL = /\b(register|ledger|labels?|field ?notes?|catalogue card|index card|x-?rays?|radiograph)\b/i;

/** What the record says of the animal photographed: a preserved one, one in human care, or one seen in the wild. */
export function photoOrigin(occ: any): string {
  const basis = String(occ?.basisOfRecord || "").toUpperCase();
  const said = `${occ?.degreeOfEstablishment || ""} ${occ?.establishmentMeans || ""} ${occ?.occurrenceRemarks || ""}`.toLowerCase();
  if (basis === "LIVING_SPECIMEN" || /captiv|cultivated|managed|aquarium/.test(said)) return "Captive or cultivated";
  if (/PRESERVED|MATERIAL|FOSSIL/.test(basis)) return "Museum specimen";
  return /OBSERVATION/.test(basis) ? "Wild specimen" : "";
}

/** The one photo to stand for a species: seen in the wild if there is one, else of a museum specimen; never one in human care. */
export function heroPhoto(photos: Photo[]): Photo | null {
  const shown = photos.filter((p) => p.show && !p.document);
  return shown.find((p) => p.origin === "Wild specimen") || shown.find((p) => p.origin === "Museum specimen") || shown.find((p) => !p.origin) || null;
}

/** That photo with its credit, at the top of a species panel. */
export function heroHtml(p: Photo): string {
  const who = p.creator || p.rightsHolder;
  const licence = p.licence.url ? `<a href="${esc(p.licence.url)}" target="_blank" rel="noopener noreferrer license">${esc(p.licence.name)}</a>` : esc(p.licence.name);
  return `<figure class="species-hero"><a href="#species-photos" data-hero title="More photos of it"><img src="${esc(gbifImageCacheUrl(p.occurrenceKey, p.identifier, "400x"))}" alt="${esc(p.origin || "Photo")}${who ? `, photo by ${esc(who)}` : ""}" referrerpolicy="no-referrer" /></a>
    <figcaption>${esc(p.origin || "Photo from a GBIF record")} · ${who ? `photo by ${esc(who)}` : "photo"} (${licence}) · <a href="${esc(p.link)}" target="_blank" rel="noopener noreferrer">source</a></figcaption></figure>`;
}

/** The still images of one GBIF occurrence (API JSON), each judged for this context. */
export function photosFromOccurrence(occ: any, embed = false): Photo[] {
  if (!occ || !Array.isArray(occ.media)) return [];
  const key = String(occ.key ?? occ.gbifID ?? "");
  if (!/^\d{1,12}$/.test(key)) return [];
  const out: Photo[] = [];
  for (const m of occ.media) {
    if (!m) continue;
    const isImage = m.type === "StillImage" || /^image\//i.test(String(m.format || ""));
    const identifier = httpUrl(m.identifier);
    if (!isImage || !identifier) continue;
    const licence = photoLicence(m.license);
    const creator = clean(m.creator);
    const rightsHolder = clean(m.rightsHolder);
    const credited = Boolean(creator || rightsHolder) || licence.code === "cc0" || licence.code === "pdm";
    let reason = "";
    if (!licence.display) reason = licence.code === "by-nd" || licence.code === "by-nc-nd" ? "no-derivatives licence" : licence.name;
    else if (!credited) reason = "no photographer or rights holder named";
    else if (embed && !licence.commercial) reason = "non-commercial licence";
    out.push({
      occurrenceKey: key,
      identifier,
      thumb: gbifImageCacheUrl(key, identifier),
      link: httpUrl(m.references) || `https://www.gbif.org/occurrence/${key}`,
      creator,
      rightsHolder,
      licence,
      dataset: clean(occ.datasetName),
      origin: photoOrigin(occ),
      document: NOT_THE_ANIMAL.test(`${m.title || ""} ${m.description || ""}`),
      show: !reason,
      reason,
    });
  }
  return out;
}

/** Up to ``limit`` photos from a GBIF occurrence search, at most ``perRecord`` from each record. */
export function photosFromSearch(json: any, embed = false, limit = 6, perRecord = 1): Photo[] {
  const shown: Photo[] = [];
  for (const occ of (json && Array.isArray(json.results)) ? json.results : []) {
    const ph = photosFromOccurrence(occ, embed).filter((p) => p.show).slice(0, perRecord);
    for (const p of ph) if (shown.length < limit) shown.push(p);
  }
  return shown;
}

function esc(s: string): string {
  return String(s)
    .split("&").join("&amp;")
    .split("<").join("&lt;")
    .split(">").join("&gt;")
    .split(String.fromCharCode(34)).join("&quot;")
    .split("'").join("&#39;");
}

/** The credit line: creator, rights holder, licence (linked), source (linked), and that GBIF resized it. */
export function photoCreditHtml(p: Photo): string {
  // 2026-12-25: a holder written with its own ©, and no creator: one sign, one name
  const owner = String(p.rightsHolder || "").replace(/^\s*©\s*/, "");
  const who = p.creator || owner;
  const holder = owner && p.creator && owner !== p.creator ? ` (© ${esc(owner)})` : "";
  const pd = p.licence.code === "cc0" || p.licence.code === "pdm";
  const licence = p.licence.url
    ? `<a href="${esc(p.licence.url)}" target="_blank" rel="noopener noreferrer license">${esc(p.licence.name)}</a>`
    : esc(p.licence.name);
  const credit = who ? `Photo: ${pd ? "" : "© "}${esc(who)}${holder}` : "Photo";
  return `${credit} · ${licence} · <a href="${esc(p.link)}" target="_blank" rel="noopener noreferrer">source</a> · via GBIF, resized`;
}

/** A figure for a shown photo, or a plain link for one we may not display. */
export function photoHtml(p: Photo): string {
  if (!p.show) {
    return `<li class="photo-link"><a href="${esc(p.link)}" target="_blank" rel="noopener noreferrer">Photo at its source</a>
      <span class="muted">(${esc(p.reason)}${p.creator || p.rightsHolder ? `, © ${esc(p.creator || p.rightsHolder)}` : ""})</span></li>`;
  }
  const alt = `Photo${p.creator ? ` by ${p.creator}` : ""}${p.dataset ? `, ${p.dataset}` : ""}`;
  return `<li class="photo-item"><figure><a href="${esc(p.link)}" target="_blank" rel="noopener noreferrer"><img src="${esc(p.thumb)}"
    alt="${esc(alt)}" loading="lazy" referrerpolicy="no-referrer" width="200" /></a><figcaption>${photoCreditHtml(p)}</figcaption></figure></li>`;
}
