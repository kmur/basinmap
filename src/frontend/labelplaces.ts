// 2026-12-31: the places on old labels as we read them today: an old name ("Benito", now the Mbini), or a country that the museum's
// record has wrong (Kinyamkolo on Lake Tanganyika under Tanzania, in Zambia). One table for all pages, src/frontend/data/label-places.json,
// edited by hand; data-pipeline/place_audit.py reads it the same way. The museum's words and country are never replaced: ours stand
// beside them, with the reason, a source and how sure it is. Unit-tested in tests/labelplaces.test.mts.

export interface LabelPlace { id: string; find?: string; g?: number[]; in: string[]; label: string; now: string; c: string[]; what: string; at?: [number, number]; basin?: string; state?: string; // `state`: the one a former province lies in, for the shaded areas
 
  sure: "documented" | "likely" | "open"; or?: string; why: string; source: [string, string] }
type On = { p?: string; c: string; g?: number; x?: 1; a?: 1 };

export const plainLabel = (s: any) => String(s ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

let places: LabelPlace[] = [], tests: (RegExp | null)[] = [];
const seen = new Map<string, LabelPlace | undefined>();
export function usePlaces(rows: LabelPlace[]): void {
  places = rows;
  tests = rows.map((q) => (q.find ? new RegExp(q.find) : null));
  seen.clear();
}

/** The first entry that fits a record: its number on GBIF, or the words of its label with the country the museum gives. None for a place kept back or an aquarium. */
export function placeOn(r: On): LabelPlace | undefined {
  if (r.x || r.a) return undefined;
  const one = r.g ? places.find((q) => q.g?.includes(r.g!)) : undefined;
  if (one || !r.p) return one;
  const key = `${r.c}|${r.p}`;
  if (!seen.has(key)) { const t = plainLabel(r.p); seen.set(key, places.find((q, i) => tests[i]?.test(t) && q.in.includes(r.c || ""))); }
  return seen.get(key);
}

/** The country to count a record under: ours where the museum's cannot be right and the place lies in one country, else the museum's. */
export function countryOf(r: On): string {
  const q = placeOn(r);
  return q && q.sure !== "open" && q.c.length === 1 && !q.c.includes(r.c) ? q.c[0] : r.c === "ZZ" ? "" : r.c;
}

const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as any)[c]);
const SURE = { documented: "Today", likely: "Probably", open: "Perhaps" };

/** Does the label itself have today's name, as "Villa Bella [Rio Amazonas at Parintins]"? Then there is nothing to add. */
const told = (q: LabelPlace, text = "") => { const name = plainLabel(q.now).split(/[^a-z]+/).find((w) => w.length > 4 && !/^(probably|river|falls|lower|upper|country)$/.test(w)); return Boolean(name && new RegExp(`\\b${name}\\b`).test(plainLabel(text))); };

/** The line under a label: "Today Bujumbura", which opens to the reason, the source and what else it could be. */
export function placeNote(r: On): string {
  const q = placeOn(r);
  if (!q || q.c.includes(r.c) && !q.or && !q.g && told(q, r.p)) return "";
  const river = q.basin ? ` <a href="/river?basin=${esc(q.basin)}">What is recorded there now</a>` : "", out = q.source[1].startsWith("/") ? "" : ` target="_blank" rel="noopener noreferrer"`;
  return `<details class="col-place"><summary>${SURE[q.sure]}: ${esc(q.now)}</summary>${esc(q.why)}${q.or ? ` It could also be ${esc(q.or)}.` : ""} Source: <a href="${esc(q.source[1])}"${out}>${esc(q.source[0])}</a>.${river}</details>`;
}

/** The country column: the museum's country, and ours below it where that one cannot be right or is missing. */
export function countryCell(r: On, name: (code: string) => string): string {
  const q = placeOn(r), had = r.c && r.c !== "ZZ" ? name(r.c) : "";
  if (!q || q.c.includes(r.c)) return esc(had);
  const ours = q.c.map(name).join(" or ");
  return `${esc(ours)}<br /><span class="rv-care">${had ? `the museum has ${esc(had)}` : "the museum has none"}</span>`;
}

/** Records whose country we count otherwise than the museum, for the note under a list of countries. */
export const recounted = (rows: On[]) => rows.filter((r) => countryOf(r) !== (r.c === "ZZ" ? "" : r.c)).length;
