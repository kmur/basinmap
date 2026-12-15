// 2026-12-14: Excel workbooks (.xlsx) for Your localities, read in the browser with no library: an .xlsx file is a
// zip of XML files. The zip is read here; each part is inflated with the browser's own DecompressionStream
// ("deflate-raw": Chrome 80+, Safari 16.4+, Firefox 113+). Every sheet becomes rows of text; the caller keeps the
// sheet with the most coordinates (localities.ts pickTable). Numbers keep their digits (no float noise), cells
// formatted as dates become ISO dates (2019-03-01), and empty cells keep their columns.

export interface XlsxSheet { name: string; rows: string[][] }

/** The files in a zip: name -> how to read its bytes. */
function zipEntries(buf: Uint8Array): Map<string, { method: number; start: number; size: number }> {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 66000); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("not a zip file");
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const out = new Map<string, { method: number; start: number; size: number }>();
  const dec = new TextDecoder();
  for (let n = 0; n < count && p + 46 <= buf.length; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true);
    const size = dv.getUint32(p + 20, true);
    const nameLen = dv.getUint16(p + 28, true);
    const extraLen = dv.getUint16(p + 30, true);
    const commentLen = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    const name = dec.decode(buf.subarray(p + 46, p + 46 + nameLen));
    const start = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
    out.set(name.replace(/^\/+/, ""), { method, start, size });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

async function inflate(bytes: Uint8Array): Promise<Uint8Array> {
  const ds = new (globalThis as any).DecompressionStream("deflate-raw");
  const stream = new Blob([bytes as any]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function readPart(buf: Uint8Array, entries: ReturnType<typeof zipEntries>, name: string): Promise<string | null> {
  const e = entries.get(name);
  if (!e) return null;
  const raw = buf.subarray(e.start, e.start + e.size);
  const bytes = e.method === 0 ? raw : e.method === 8 ? await inflate(raw) : null;
  if (!bytes) throw new Error(`${name}: compression method ${e.method} is not supported`);
  return new TextDecoder().decode(bytes);
}

function unescapeXml(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|lt|gt|amp|quot|apos);/gi, (_m, e: string) => {
    const k = e.toLowerCase();
    if (k === "lt") return "<";
    if (k === "gt") return ">";
    if (k === "amp") return "&";
    if (k === "quot") return '"';
    if (k === "apos") return "'";
    return String.fromCodePoint(k[1] === "x" ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10));
  });
}

/** The text of every <t> in a piece of XML (a shared string or an inline string, rich text included). */
function texts(xml: string): string {
  let out = "";
  for (const m of xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>|<t(?:\s[^>]*)?\/>/g)) out += unescapeXml(m[1] || "");
  return out;
}

export function sharedStrings(xml: string | null): string[] {
  if (!xml) return [];
  return [...xml.matchAll(/<si(?:\s[^>]*)?>([\s\S]*?)<\/si>|<si\s*\/>/g)].map((m) => texts(m[1] || ""));
}

/** Which cell styles (by index) are dates: the built-in date formats and custom formats with d, m or y. */
export function dateStyles(xml: string | null): Set<number> {
  const out = new Set<number>();
  if (!xml) return out;
  const custom = new Map<number, string>();
  for (const m of xml.matchAll(/<numFmt\s[^>]*numFmtId="(\d+)"[^>]*formatCode="([^"]*)"/g)) custom.set(Number(m[1]), unescapeXml(m[2]));
  const isDate = (id: number) => {
    if ((id >= 14 && id <= 22) || (id >= 45 && id <= 47)) return true;
    const code = custom.get(id);
    if (!code) return false;
    const bare = code.replace(/"[^"]*"|\[[^\]]*\]|\\./g, "");
    return /[dy]/i.test(bare) || /m/i.test(bare) && !/[0#]/.test(bare);
  };
  const xfs = /<cellXfs[^>]*>([\s\S]*?)<\/cellXfs>/.exec(xml);
  if (!xfs) return out;
  // every <xf> counts for the index, with or without a numFmtId (0, General, when absent)
  [...xfs[1].matchAll(/<xf(\s[^>]*)?\/?>/g)].forEach((m, i) => {
    if (isDate(Number(/numFmtId="(\d+)"/.exec(m[1] || "")?.[1] || 0))) out.add(i);
  });
  return out;
}

/** An Excel date serial as an ISO date (with the time when it has one). */
export function excelDate(serial: number, date1904 = false): string {
  const ms = Math.round((serial + (date1904 ? 1462 : 0)) * 86400000) + Date.UTC(1899, 11, 30);
  const iso = new Date(ms).toISOString();
  return iso.endsWith("T00:00:00.000Z") ? iso.slice(0, 10) : iso.slice(0, 16).replace("T", " ");
}

/** A number as written, without float noise (3.4651283000000002 -> 3.4651283). */
export function plainNumber(v: string): string {
  const n = Number(v);
  if (!isFinite(n)) return v;
  return String(Number(n.toPrecision(15)));
}

function columnIndex(ref: string): number {
  const letters = /^[A-Z]+/.exec(ref)?.[0] || "";
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

/** One worksheet's XML as rows of text. */
export function sheetRows(xml: string, strings: string[], dates: Set<number>, date1904 = false): string[][] {
  const rows: string[][] = [];
  for (const rm of xml.matchAll(/<row(?:\s[^>]*)?>([\s\S]*?)<\/row>|<row\s[^>]*\/>/g)) {
    const row: string[] = [];
    let next = 0;
    for (const cm of (rm[1] || "").matchAll(/<c(\s[^>]*)?(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cm[1] || "";
      const body = cm[2] || "";
      const ref = /\sr="([A-Z]+\d+)"/.exec(attrs)?.[1];
      const col = ref ? columnIndex(ref) : next;
      const type = /\st="(\w+)"/.exec(attrs)?.[1] || "n";
      const style = Number(/\ss="(\d+)"/.exec(attrs)?.[1] || -1);
      const v = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1];
      let text = "";
      if (type === "s") text = strings[Number(v)] ?? "";
      else if (type === "inlineStr") text = texts(body);
      else if (type === "str" || type === "e") text = unescapeXml(v || "");
      else if (type === "b") text = v === "1" ? "TRUE" : v === undefined ? "" : "FALSE";
      else if (v !== undefined) text = dates.has(style) ? excelDate(Number(v), date1904) : plainNumber(unescapeXml(v));
      while (row.length < col) row.push("");
      row[col] = text.trim();
      next = col + 1;
    }
    rows.push(row);
  }
  while (rows.length && rows[rows.length - 1].every((c) => !c)) rows.pop();
  const width = Math.max(0, ...rows.map((r) => r.length));
  return rows.map((r) => r.concat(Array(width - r.length).fill("")));
}

/** Every sheet of an .xlsx workbook, in the workbook's order (at most 20). */
export async function readXlsx(data: ArrayBuffer | Uint8Array): Promise<XlsxSheet[]> {
  const buf = data instanceof Uint8Array ? data : new Uint8Array(data);
  const entries = zipEntries(buf);
  const workbook = await readPart(buf, entries, "xl/workbook.xml");
  if (!workbook) throw new Error("not an Excel workbook (.xlsx)");
  const rels = (await readPart(buf, entries, "xl/_rels/workbook.xml.rels")) || "";
  const targets = new Map<string, string>();
  for (const m of rels.matchAll(/<Relationship\s[^>]*>/g)) {
    const id = /\sId="([^"]+)"/.exec(m[0])?.[1];
    const target = /\sTarget="([^"]+)"/.exec(m[0])?.[1];
    if (id && target) targets.set(id, target.startsWith("/") ? target.slice(1) : `xl/${target}`.replace(/\/\.\//g, "/"));
  }
  const strings = sharedStrings(await readPart(buf, entries, "xl/sharedStrings.xml"));
  const dates = dateStyles(await readPart(buf, entries, "xl/styles.xml"));
  const date1904 = /date1904="(1|true)"/.test(workbook);
  const out: XlsxSheet[] = [];
  for (const m of [...workbook.matchAll(/<sheet\s[^>]*>/g)].slice(0, 20)) {
    const name = unescapeXml(/\sname="([^"]*)"/.exec(m[0])?.[1] || `Sheet ${out.length + 1}`);
    const rid = /\sr:id="([^"]+)"/.exec(m[0])?.[1] || "";
    const path = targets.get(rid) || `xl/worksheets/sheet${out.length + 1}.xml`;
    const xml = await readPart(buf, entries, path);
    if (xml) out.push({ name, rows: sheetRows(xml, strings, dates, date1904) });
  }
  return out;
}
