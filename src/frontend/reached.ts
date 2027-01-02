// 2026-12-26: "How this fish reached science" on the species report: collected or given, kept in a museum, named, known today; and
// under it which species were merged into it and which were split off. From beginnings/<x>.json (build_dist.py), made by
// data-pipeline/first_specimens.py and lineage.py. A step nobody recorded is left out, never guessed. A giver is not a
// collector, the year a museum entered a fish is not the year of the catch, and a withheld place (`x`) has no number and no link.
// Unit-tested in tests/reached.test.mts.

import { MUSEUMS } from "./museums.ts";
import { authorHtml, inAuthority, linkedHtml, pageOf, type PeopleIndex } from "./people.ts";

export interface Beginning {
  t?: string; m?: string; l?: number; c?: number; land?: string; w?: string; d?: 1; who?: [string, string]; by?: [string, string, string][]; at?: [string, string, string?][]; y?: number; e?: number; x?: 1; p?: string; g?: number; n?: string; now?: [string, string[], string, string, string, string];
  /** The pages of its museum [id, name] and of the publication that named it [id, title, year]. */
  mu?: [string, string]; pub?: [string, string, number];
  o?: string; was?: string[]; after?: [string, string][]; genus?: [string, string, string, string][];
  found?: Find; in?: [string, string][]; out?: [string, string, string, string][];
}
/** From finds.json, by hand: who found the species before the type specimen, and who sent that specimen if the label's name is not its collector's. */
export interface Find { y: number; by: string; place: string; note: string; sources: [string, string][]; sent?: { when: string; by: [string, string]; note: string; sources: [string, string][] } }
export interface Today { key: string; name: string; authorship: string; records: number; basins: number }
export interface Extras { museums?: Record<string, string>; people?: PeopleIndex | null; paper?: string; noun?: string; country?: (code: string) => string; home?: string }

type Esc = (s: any) => string;
const many = (n: number, one: string) => `${n.toLocaleString("en-US")} ${one}${n === 1 ? "" : "s"}`;
const WORDS = ["", "one year", "two years", "three years", "four years", "five years", "six years", "seven years", "eight years", "nine years", "ten years"];
const listed = (rows: string[]) => (rows.length > 1 ? `${rows.slice(0, -1).join(", ")} and ${rows[rows.length - 1]}` : rows[0] || "");
export const yearOf = (authorship: string): number => Number(/\b(1[789]\d\d|20\d\d)\b/.exec(authorship)?.[1] || 0);

/** Which file has a species. */
export const beginningsFile = (key: string): string => `/beginnings/${encodeURIComponent(key.slice(-1))}.json`;

/** What a type specimen is, in words; `n` is how many jars of that kind we found. */
export function typeWords(t: string, jars = 1): string {
  if (t === "Holotype") return "Holotype: the one specimen that fixes the name";
  if (t === "Lectotype") return "Lectotype: chosen later as the one specimen that fixes the name";
  if (t === "Syntype") return jars > 1 ? `Syntypes: one of ${jars} records of the specimens on which the name rests together` : "Syntypes: the name rests on these specimens together";
  if (t === "Paralectotype" || t === "Paratype") return `${t}: one of the other first specimens. Another one fixes the name`;
  return "Type specimen";
}

const bare = (s: string) => s.normalize("NFD").replace(/[^A-Za-z]/g, "").toLowerCase();
/** 2027-01-02: an undated type specimen that may belong to another name. Museums list types under today's name of the species,
 *  also those of later names that are counted as it now: Paris has the "holotype" of Linnaeus's carp of 1758 from Nordmann, who
 *  was born in 1803 and is honored in Cyprinus nordmannii Valenciennes, 1842. Two signs, both from the data alone: the collector
 *  is honored in such a later name (and is no author of this one), or the name is older than 1800, when nobody chose type
 *  specimens. Neither proves it, and the page says so. */
export function doubtOf(b: Beginning, s: { authorship: string }): { other: [string, string] | null; early: boolean } | null {
  const named = yearOf(s.authorship);
  if (!b.t || !named || b.y || b.e || b.found) return null;
  const by = new Set(s.authorship.split(/[^\p{L}'’-]+/u).map(bare));
  const who = b.d ? [] : String(b.w || "").split(/[,&;.\s]+/).map(bare).filter((w) => w.length >= 5 && !by.has(w));
  const other = (b.in || []).find(([name, a]) => {
    const last = bare(name.split(" ").pop() || "");
    return yearOf(a) > named && who.some((w) => last.startsWith(w.slice(0, -1)) && last.length - w.length <= 3 && last.length > w.length - 1);
  });
  return other ? { other: [other[0], other[1]], early: named < 1800 } : named < 1800 ? { other: null, early: true } : null;
}

/** The sentence over the strip. */
export function leadOf(b: Beginning, named: number): string {
  if (b.found && named > b.found.y) return `Found by ${b.found.y} and named ${WORDS[named - b.found.y] || `${named - b.found.y} years`} later.`;
  if (!b.t || !named) return "";
  if (b.y) {
    const n = named - b.y;
    return n <= 0 ? `${b.d ? "Given" : "Collected"} and named in the same year, ${named}.` : `Collected in ${b.y} and named ${WORDS[n] || `${n} years`} later.`;
  }
  return b.e && b.e <= named ? `In the museum by ${b.e}${b.e === named ? " and named the same year" : `, named in ${named}`}.` : "";
}

/** The authors of a name: by their full names if every one of them has a page, else as written, with a link on those who have one. */
function authors(s: Today, x: Extras, esc: Esc): string {
  const all = s.authorship.replace(/[()]/g, "").trim(), said = all.replace(/,?\s*\b(1[789]\d\d|20\d\d)\b.*$/, "").trim();
  const found = x.people ? inAuthority(all, x.people, s.key, s.name).filter(([, to]) => to <= said.length) : [];
  const who = [...new Set(found.map(([, , p]) => p))].map((p) => x.people!.people[p]);
  return who.length && who.length === said.split(/\s*(?:,|&| and )\s*/).filter(Boolean).length
    ? listed(who.map((p) => `<a href="${esc((x.home || "") + pageOf(p, "author"))}">${esc(p[0])}</a>`)) : linkedHtml(said, found, x.people || null, esc, x.home);
}

const step = (when: string, what: string, more: string[]) => `<li><span class="rs-when">${when}</span><div class="rs-what">${what}</div>${more.filter(Boolean).map((m) => `<div class="rs-more">${m}</div>`).join("")}</li>`;

/** The words of a label with a link on each person who has a page. Somebody alone on it stands there by the full name. */
export function labeled(words: string, by: [string, string, string][], home: string, esc: Esc): string {
  const a = (text: string, url: string) => `<a href="${esc(home + url)}">${esc(text)}</a>`;
  if (by.length === 1 && by[0][0] === words) return a(by[0][1], by[0][2]);
  let out = "", at = 0;
  for (const [piece, , url] of by) {
    const i = words.indexOf(piece, at);
    if (i < 0) continue;
    out += esc(words.slice(at, i)) + a(piece, url);
    at = i + piece.length;
  }
  return out + esc(words.slice(at));
}

/** Whom Bionomia names as the collector: to the page here if there is one, else to the page there. */
export function attributedTo(at: [string, string, string?][] | undefined, home: string, esc: Esc): string {
  if (!at?.length) return "";
  const there = (q: string, text: string) => `<a href="https://bionomia.net/${encodeURIComponent(q)}" target="_blank" rel="noopener noreferrer">${esc(text)} ↗</a>`;
  return `${listed(at.map(([name, q, url]) => (url ? `<a href="${esc(home + url)}">${esc(name)}</a>` : there(q, name))))}, according to ${at.some(([, , url]) => url) ? there(at.find(([, , url]) => url)![1], "Bionomia") : "Bionomia"}`;
}

/** Slips of the pen in the museums' records: the name is shown right, and the museum's spelling is told under it. */
const MISSPELLED: [string, string][] = [["Axlerod", "Axelrod"]];

const sourced = (rows: [string, string][], esc: Esc) => `${rows.length > 1 ? "Sources" : "Source"}: ${rows.map(([name, url]) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(name)}</a>`).join(", ")}`;

/** The steps, from the specimen to today's name; "" when there is nothing to tell beyond the name itself. */
export function stripHtml(b: Beginning, s: Today, x: Extras, esc: Esc): string {
  const named = yearOf(s.authorship), home = x.home || "", out: string[] = [];
  const known = x.people ? inAuthority(s.authorship, x.people, s.key, s.name).length > 0 : false;
  if (!b.t && !b.found && !known && !b.after?.length && !b.genus?.length) return "";
  let aside: string[] = [];
  const gaps: string[] = [], find = b.found, sent = find?.sent;
  if (find) out.push(step(String(find.y), `Found by <strong>${esc(find.by)}</strong>`, [esc(find.place), esc(find.note), sourced(find.sources, esc)]));
  if (b.t) {
    const year = b.y ? String(b.y) : b.e ? `By ${b.e}` : "Undated"; // 2027-01-02: it said "By 1758", our conclusion from the year of the name, as if the museum knew
    const page = b.who ? `${home}/collector?who=${encodeURIComponent(b.who[0])}` : "";
    const slip = MISSPELLED.find(([wrong]) => b.w?.includes(wrong)), right = slip ? b.w!.replace(slip[0], slip[1]) : b.w || "";
    const alone = b.w && !/[,&;]| and /.test(b.w), told = Boolean(page && b.by?.some(([, , url]) => home + url === page));
    const one = b.by?.length ? told : b.who && alone;
    const who = !b.w ? "" : b.by?.length ? labeled(b.w, b.by, home, esc) : one ? `<a href="${esc(page)}">${esc(b.who![1])}</a>` : esc(right);
    const place = [b.x ? "" : b.p || "", b.land && x.country ? x.country(b.land) : ""].filter(Boolean).join(", ");
    const at = out.length;
    if (!sent) out.push(step(year, who ? `${b.d ? "Given by" : "Collected by"} <strong>${who}</strong>` : "Collected", [slip ? `The museum’s record spells it “${esc(b.w)}”.` : "", attributedTo(b.at, home, esc), esc(place), b.now && !b.x ? `${b.now[2] === "documented" ? "Today" : "Probably"} ${esc(b.now[0])}${!b.now[1].includes(b.land || "") && x.country ? `, ${esc(b.now[1].map(x.country).join(" or "))}` : ""}. ${esc(b.now[3])} Source: <a href="${esc((b.now[5].startsWith("/") ? home : "") + b.now[5])}"${b.now[5].startsWith("/") ? "" : ` target="_blank" rel="noopener noreferrer"`}>${esc(b.now[4])}</a>.` : "", b.x ? `We leave the place out here, because the species is threatened or sought after. The map shows the points that GBIF publishes.` : "", page && !one ? `<a href="${esc(page)}">${esc(b.who![1])}</a>` : "", !b.y && b.e ? "The year is when the museum entered it." : ""]));
    if (sent) { /* told with the museum */ } else if (b.d) gaps.push("The museum’s record names who gave these specimens, not who collected them.");
    else if (!b.w) gaps.push("The museum’s record on GBIF does not say who collected it.");
    const code = b.m && b.m.length < 36 ? b.m : "", museum = b.m ? MUSEUMS[b.m] || x.museums?.[b.m] || code : "";
    const number = b.n ? (code && !b.n.toUpperCase().includes(code.toUpperCase()) && code !== "PUC-RS" ? `${code} ${b.n}` : b.n) : "";
    out.push(step(sent ? esc(sent.when) : "", museum ? `Kept in <strong>${b.mu ? `<a href="${esc(home)}/museum?id=${esc(b.mu[0])}">${esc(museum)}</a>` : esc(museum)}</strong>` : "Kept in a museum", [`${doubtOf(b, s) ? `Listed by the museum as ${esc(b.t.toLowerCase())}, not confirmed` : esc(typeWords(b.t, b.l))}.${b.c && b.c > 1 ? ` ${many(b.c, "specimen")} under this number.` : ""}`,
      sent ? `Sent by <a href="${esc(home + sent.by[1])}">${esc(sent.by[0])}</a>. ${esc(sent.note)} ${sourced(sent.sources, esc)}` : "", sent && place ? `Place on the label: ${esc(b.p && x.country && b.p.includes(x.country(b.land || "")) ? b.p : place)}` : "",
      b.g && !b.x ? `<a href="https://www.gbif.org/occurrence/${Number(b.g)}" target="_blank" rel="noopener noreferrer">${esc(number || "The record on GBIF")} ↗</a>` : ""]));
    const doubt = doubtOf(b, s);
    if (doubt) {
      aside = out.splice(at); // told after the name, and as what the museum's record says
      gaps.push(`Not confirmed: the museum’s record lists this specimen as a type under today’s name of the species, without a date and without saying for which name.${doubt.early ? ` In ${named} nobody chose type specimens yet.` : ""}${doubt.other ? ` Its collector is honored in ${doubt.other[0]} (${doubt.other[1].replace(/[()]/g, "")}), a later name that is counted as this species today, so it may be a type of that one.` : ""}`);
    }
  } else gaps.push("We found no type specimen of it on GBIF, so the story starts with the name.");
  const by = authors(s, x, esc);
  const moved = s.authorship.trim().startsWith("(");
  out.push(step(named ? String(named) : "", by ? `Named by <strong>${by}</strong>` : "Named", [b.o && b.o !== s.name ? `as <em>${esc(b.o)}</em>` : moved ? "in another genus than today’s" : "",
    b.after?.length ? `after ${listed(b.after.map(([n, url]) => `<a href="${esc(home + url)}">${esc(n)}</a>`))}` : "", b.pub ? `in <a href="${esc(home)}/publication?id=${esc(b.pub[0])}">${esc(b.pub[1])}</a>, ${Number(b.pub[2])}` : "", x.paper ? `<a href="${esc(x.paper)}" target="_blank" rel="noopener noreferrer">First description ↗</a>` : ""]));
  if (aside.length) out.push(...aside);
  const honors = (b.genus || []).map(([n, url, g, who]) => `The genus <em>${esc(g)}</em> (${authorHtml(who, esc, { name: g })}) honors <a href="${esc(home + url)}">${esc(n)}</a>.`).join(" "); // the genus, not this species
  out.push(step("Today", `Known as <strong><em>${esc(s.name)}</em></strong>`, [honors, `${many(s.records, "record")} in ${many(s.basins, "basin")} on this map`, b.was?.length ? `Also placed in ${listed(b.was.map((g) => `<em>${esc(g)}</em>`))} at one time` : ""]));
  const lead = leadOf(b, named);
  return `${lead ? `<p class="rs-lead">${esc(lead)}</p>` : ""}<ol class="rs-steps">${out.join("")}</ol>${gaps.length ? `<p class="muted-note">${esc(gaps.join(" "))}</p>` : ""}`;
}

const SHOWN = 8;
const fold = (rows: string[], what: string) => `<ul>${rows.slice(0, SHOWN).join("")}</ul>${rows.length > SHOWN ? `<details><summary>${rows.length - SHOWN} more ${what}</summary><ul>${rows.slice(SHOWN).join("")}</ul></details>` : ""}`;

/** What was merged into it on the left, itself in the middle, what was split off on the right. */
export function lineageHtml(b: Beginning, s: Today, x: Extras, esc: Esc): string {
  const merged = b.in || [], split = new Map<string, { key: string; forms: string[] }>();
  for (const [word, by, now, key] of b.out || []) {
    if (!split.has(now)) split.set(now, { key, forms: [] });
    split.get(now)!.forms.push(`<em>${esc(word)}</em> ${authorHtml(by, esc, { name: word })}`);
  }
  if (!merged.length && !split.size) return "";
  const left = merged.map(([name, by]) => `<li><em>${esc(name)}</em> <span class="rs-by">${authorHtml(by.replace(/[()]/g, ""), esc, { name })}</span></li>`);
  const right = [...split].map(([now, v]) => `<li>${v.key ? `<a href="${esc(`${x.home || ""}/?report=species&species=${encodeURIComponent(v.key)}`)}"><em>${esc(now)}</em></a>` : `<em>${esc(now)}</em>`} <span class="rs-by">as ${listed(v.forms)}</span></li>`);
  const title = merged.length && split.size ? "Merged into it, and split from it" : merged.length ? "Merged into it" : "Split from it";
  return `<h4>${title}</h4><div class="rs-tree${merged.length ? " has-in" : ""}${split.size ? " has-out" : ""}">
    ${merged.length ? `<div class="rs-in"><h5>Once species or forms of their own, now counted as this one</h5>${fold(left, "names")}</div>` : ""}
    <div class="rs-self"><em>${esc(s.name)}</em><span class="rs-by">${authorHtml(s.authorship.replace(/[()]/g, ""), esc, { key: s.key, name: s.name })}</span></div>
    ${split.size ? `<div class="rs-out"><h5>Once counted as forms of this one, now under other species</h5>${fold(right, "species")}</div>` : ""}</div>
    <p class="muted-note">Each year is when a name was given, not when it was merged or split. This follows the Catalogue of Life; specialists may see it otherwise, and a split that left no old name behind is missing here.</p>`;
}

export function reachedHtml(b: Beginning | undefined, s: Today, x: Extras, esc: Esc): string {
  const row = b || {}, strip = stripHtml(row, s, x, esc), tree = lineageHtml(row, s, x, esc);
  return strip || tree ? `<h3>${strip ? `How this ${esc(x.noun || "fish")} reached science` : "Its name through time"}</h3>${strip}${tree}` : "";
}
