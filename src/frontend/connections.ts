// 2026-12-31: the connections on the pages of people, groups and expeditions, read from both sides, each with its kind and its source;
// and the first specimens whose label has the person's name. From data-pipeline/registry (registry_site.py), put into the file of
// each page by build_dist.py. Unit-tested in tests/connections.test.mts.

import { authorHtml } from "./people.ts";

/** `d`: computed from the records by a rule, then accepted. `c`: 1 likely, as the source itself says or for want of one; 2 only a possibility. `p` is somebody told of on this page who has none of their own; without `u` the other one has no page, or it is this one. */
export interface Tie { p?: string; k: string; n: string; u?: string; w?: string; s?: [string, string][]; d?: 1; c?: 1 | 2 }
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
  const one = (t: Tie) => `<li>${t.u ? `<a href="${esc(t.u)}"${/^https:/.test(t.u) ? ' target="_blank" rel="noopener noreferrer"' : ""}>${esc(t.n)}${/^https:/.test(t.u) ? " ↗" : ""}</a>` : esc(t.n)}${t.c ? ` <span class="col-type">${t.c === 2 ? "only possible" : "likely"}</span>` : ""}${t.w || t.s?.length ? `${t.w ? ":" : ""} <span class="rv-care">${[t.w ? esc(t.w) : "", t.s?.length ? `Source: ${t.s.map(([title, url]) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(title)}</a>`).join(", ")}` : ""].filter(Boolean).join(". ")}</span>` : ""}</li>`;
  const ul = (part: string[]) => `<ul class="bag-places">${part.join("")}</ul>`;
  const listed = (li: string[]) => li.length <= MOST + 1 ? ul(li) : `${ul(li.slice(0, MOST))}<details class="col-more"><summary>${li.length - MOST} more</summary>${ul(li.slice(MOST))}</details>`;
  return `<div class="rv-panel" id="connections"><h3>Connections</h3><dl class="ties">${[...kinds].map(([kind, rows]) => `<div><dt>${esc(kind)}</dt><dd>${listed(rows.map(one))}</dd></div>`).join("")}</dl>${ties!.links!.some((t) => t.d) ? `<p class="rv-care">Where species or specimens are counted, we compared museum records, dated drawings and the names of species. We did not check every specimen, and a shared label, book or name does not say that two people met.</p>` : ""}</div>`;
}

/** An entry of a list "named after": fields as data-pipeline/eponyms.py writes them. */
export interface Eponym { s: string; note: string; k?: string; rank?: "genus" | "species" | "subspecies"; n?: string; by?: string; now?: string; moved?: string; sure?: 1; for?: string; src?: string }

/** "Named after ...": species, then genera (whose species may honor somebody else), then names that are counted as another species today. */
export function eponymsHtml(after: Eponym[], name: string, short: string, esc: Esc, fish: Fish): string {
  if (!after.length) return "";
  const care = (parts: (string | undefined)[]) => { const t = parts.filter(Boolean).join("; "); return t ? ` <span class="rv-care">${t}</span>` : ""; };
  const also = (x: Eponym) => [x.for ? `honors ${esc(x.for)}` : "", x.moved ? `today <em>${esc(x.moved)}</em>` : "", x.sure ? "probably: the author did not say whom" : ""];
  const kinds: [string, Eponym[], (x: Eponym) => string][] = [
    ["Species", after.filter((x) => x.rank !== "genus" && !x.now), (x) => `${fish(x.s, x.k)}${care([x.by ? authorHtml(x.by, esc, { key: x.k, name: x.s }) : "", esc(x.note), ...also(x)])}`],
    ["Genera", after.filter((x) => x.rank === "genus"), (x) => `<em>${esc(x.n || x.s)}</em>${care([x.by ? `named by ${authorHtml(x.by, esc, { name: x.rank === "genus" ? x.n || x.s : x.s })}` : "", x.n ? `with ${fish(x.s, x.k)}${x.note ? `, ${esc(x.note)}` : ""}` : esc(x.note), ...also(x)])}`],
    ["Names no longer in use", after.filter((x) => x.now), (x) => `<em>${esc(x.s)}</em>${care([x.by ? `named by ${authorHtml(x.by, esc, { name: x.rank === "genus" ? x.n || x.s : x.s })}` : "", `counted today as ${fish(x.now!, x.k)}, a name that does not honor ${esc(short)}`, esc(x.note), ...also(x)])}`]];
  const shown = kinds.filter(([, rows]) => rows.length);
  return `<div class="rv-panel" id="named-after"><h3>Named after ${esc(name)}</h3>${shown.map(([title, rows, one]) => `${shown.length > 1 || title !== "Species" ? `<p class="rv-care">${title}</p>` : ""}<ul class="bag-places">${rows.map((x) => `<li>${one(x)}</li>`).join("")}</ul>`).join("")}</div>`;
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
