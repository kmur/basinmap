// 2026-12-31: the connections on the pages of people, groups and expeditions, read from both sides, each with its kind and its source;
// and the first specimens whose label has the person's name. From data-pipeline/registry (registry_site.py), put into the file of
// each page by build_dist.py. Unit-tested in tests/connections.test.mts.

/** `d`: found by a rule in the records, then accepted. `p` is somebody told of on this page who has none of their own; without `u` the other one has no page, or it is this one. */
export interface Tie { p?: string; k: string; n: string; u?: string; w?: string; s?: [string, string][]; d?: 1 }
/** 1: given, not collected; 2: the collector according to Bionomia. */
export type First = [string, string, (1 | 2)?];
export interface Ties { links?: Tie[]; first?: First[] }

type Esc = (s: any) => string;
type Fish = (name: string, key?: string) => string;
const MOST = 5; // of one kind; the others fold away
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** One panel; links of the same kind stand together. "" when there is none. */
export function connectionsHtml(ties: Ties | undefined, esc: Esc): string {
  const kinds = new Map<string, Tie[]>();
  for (const t of ties?.links || []) {
    const kind = t.p ? `${t.p} ${t.k}` : capital(t.k);
    kinds.set(kind, [...(kinds.get(kind) || []), t]);
  }
  if (!kinds.size) return "";
  const one = (t: Tie) => `<li>${t.u ? `<a href="${esc(t.u)}"${/^https:/.test(t.u) ? ' target="_blank" rel="noopener noreferrer"' : ""}>${esc(t.n)}${/^https:/.test(t.u) ? " ↗" : ""}</a>` : esc(t.n)}${t.w || t.s?.length ? `${t.w ? ":" : ""} <span class="rv-care">${[t.w ? esc(t.w) : "", t.s?.length ? `Source: ${t.s.map(([title, url]) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(title)}</a>`).join(", ")}` : ""].filter(Boolean).join(". ")}</span>` : ""}</li>`;
  const ul = (part: string[]) => `<ul class="bag-places">${part.join("")}</ul>`;
  const listed = (li: string[]) => li.length <= MOST + 1 ? ul(li) : `${ul(li.slice(0, MOST))}<details class="col-more"><summary>${li.length - MOST} more</summary>${ul(li.slice(MOST))}</details>`;
  return `<div class="rv-panel" id="connections"><h3>Connections</h3><dl class="ties">${[...kinds].map(([kind, rows]) => `<div><dt>${esc(kind)}</dt><dd>${listed(rows.map(one))}</dd></div>`).join("")}</dl>${ties!.links!.some((t) => t.d) ? `<p class="rv-care">Where species or specimens are counted, we compared museum records, dated drawings and the names of species. We did not check every specimen, and a shared label or name does not say how well two people knew each other.</p>` : ""}</div>`;
}

const FEW = 10;

/** The species whose first specimen has the person on its label. A giver is marked: that is not a collector. */
export function firstHtml(ties: Ties | undefined, short: string, esc: Esc, fish: Fish, kind: (name: string) => string = () => ""): string {
  const rows = ties?.first || [];
  if (!rows.length) return "";
  const li = rows.map(([s, k, gave]) => `<li>${fish(s, k)}${kind(s) || gave ? ` <span class="rv-care">${[esc(kind(s)), gave === 1 ? "given" : gave ? "according to Bionomia" : ""].filter(Boolean).join(" · ")}</span>` : ""}</li>`), given = rows.filter((r) => r[2] === 1).length;
  const list = (part: string[]) => `<ul class="bag-places">${part.join("")}</ul>`;
  return `<div class="rv-panel" id="first-specimens"><h3>On the label of ${rows.length === 1 ? "a first specimen" : "first specimens"}</h3>${list(li.slice(0, FEW))}${li.length > FEW ? `<details class="col-more"><summary>All ${li.length} species</summary>${list(li.slice(FEW))}</details>` : ""}
    <p class="rv-care">For ${rows.length === 1 ? "this species" : "these species"} the type specimen we show names ${esc(short)}${given === rows.length ? " as the one who gave it, not as the collector" : given ? " as collector, or as giver where marked" : " as collector"}. We checked the way each museum writes the name, not every specimen.${rows.some((r) => r[2] === 2) ? ` Where marked, <a href="https://bionomia.net" target="_blank" rel="noopener noreferrer">Bionomia</a> links the specimen to ${esc(short)}.` : ""}</p></div>`;
}
