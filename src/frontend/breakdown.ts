// 2026-12-14: two thin bars for a basin's species list: IUCN Red List category and what publishers state about
// origin (native, introduced, both, or nothing). Shared by the basin report panel and the printable report, so both
// read the same. Nothing stated is shown as its own part, never folded into "native": most GBIF records say nothing.

export interface BreakdownItem { iucn: string; origin: string } // origin: "native" | "introduced" | "mixed" | "uncertain" | ""

const IUCN_ORDER: [string, string, string][] = [
  ["CR", "Critically endangered", "#d81e05"],
  ["EN", "Endangered", "#fc7f3f"],
  ["VU", "Vulnerable", "#f9e814"],
  ["NT", "Near threatened", "#cce226"],
  ["LC", "Least concern", "#60c659"],
  ["DD", "Data deficient", "#d1d1c6"],
  ["NE", "Not assessed", "#e5edf3"],
];
const ORIGIN_ORDER: [string, string, string][] = [
  ["native", "Stated native", "#2c7fb8"],
  ["mixed", "Statements differ", "#9e9ac8"],
  ["introduced", "Stated introduced", "#e6550d"],
  ["none", "Nothing stated", "#e5edf3"],
];

export interface BreakdownPart { code: string; label: string; color: string; n: number }

export function iucnParts(items: BreakdownItem[]): BreakdownPart[] {
  const known = new Set(IUCN_ORDER.map(([c]) => c));
  const n = (c: string) => items.filter((i) => (known.has(String(i.iucn || "NE")) ? String(i.iucn || "NE") : "NE") === c).length;
  return IUCN_ORDER.map(([code, label, color]) => ({ code, label, color, n: n(code) })).filter((p) => p.n > 0);
}

export function originParts(items: BreakdownItem[]): BreakdownPart[] {
  const key = (o: string) => (o === "native" || o === "introduced" || o === "mixed" ? o : "none");
  return ORIGIN_ORDER.map(([code, label, color]) => ({ code, label, color, n: items.filter((i) => key(i.origin) === code).length })).filter((p) => p.n > 0);
}

function barHtml(title: string, parts: BreakdownPart[], esc: (s: any) => string): string {
  const total = parts.reduce((a, p) => a + p.n, 0);
  if (!total) return "";
  const segs = parts.map((p) => `<span class="bd-seg" style="flex:${p.n} 1 0;background:${p.color}" title="${esc(`${p.label}: ${p.n}`)}"></span>`).join("");
  const key = parts.map((p) => `<span class="bd-key"><span class="bd-sw" style="background:${p.color}"></span>${esc(p.label)} <strong>${esc(p.n)}</strong></span>`).join(" ");
  return `<div class="bd-row"><div class="bd-title">${esc(title)}</div><div class="bd-bar" role="img" aria-label="${esc(`${title}: ${parts.map((p) => `${p.label} ${p.n}`).join(", ")}`)}">${segs}</div><div class="bd-keys">${key}</div></div>`;
}

/** The two bars as HTML ("" for an empty list), under a heading that says which maps they count (`scope`). `esc` is the caller's HTML escaper. */
export function breakdownHtml(items: BreakdownItem[], esc: (s: any) => string, scope = ""): string {
  if (!items.length) return "";
  const iucn = barHtml("Red List category", iucnParts(items), esc);
  const origin = barHtml("Origin here, as stated by record publishers", originParts(items), esc);
  return `<div class="breakdown">${scope ? `<h3 class="bd-scope">${esc(scope)}</h3>` : ""}${iucn}${origin}<p class="bd-note">Species counts. Most GBIF records say nothing about origin, so "nothing stated" does not mean native.</p></div>`;
}

/** The CSS for the bars (the printable report has no site stylesheet). */
export const BREAKDOWN_CSS = `.breakdown{margin:.4rem 0 .8rem}.bd-row{margin:.35rem 0}.bd-title{font-size:.8em;font-weight:600;margin-bottom:.15rem}
.bd-bar{display:flex;height:12px;border-radius:3px;overflow:hidden;border:1px solid #c9d6df;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.bd-seg{display:block;min-width:2px}.bd-keys{font-size:.75em;margin-top:.15rem;display:flex;flex-wrap:wrap;gap:.1rem .7rem}
.bd-sw{display:inline-block;width:.7em;height:.7em;border-radius:2px;margin-right:.25em;vertical-align:-.05em;border:1px solid #c9d6df;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.bd-note{font-size:.72em;color:#4b6173;margin:.2rem 0 0}`;
