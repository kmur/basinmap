// 2026-12-31: whose name this is. One resolver for the whole site: the author of a scientific name, the collector or identifier on a museum's
// label, the author of a paper. It answers only for people who have a page here and only when it is sure; else the text stays as it was.
// A component writes authorHtml(), labelHtml() or citedHtml(), which is the plain text with a note of what it is; watchPeople() turns the
// names in it into links once /people-index.json is there (data-pipeline/people_index.py, made at every build, so a new page is known at once).
// Who somebody is says nothing about what they did: the words around the name do that. Unit-tested in tests/people.test.mts.
import { fetchWithin } from "./fetchwithin.ts";

export type Person = [name: string, years: string, author: string, other: string];
export interface PeopleIndex {
  v: string; people: Person[];
  authors: [person: number, surnames: string[], keys: string, years: string, names: string][];
  labels: Record<string, [person: number, museums: string, countries: string, from: number, to: number][]>;
}
/** A stretch of a text that names somebody: from, to, the person's number. */
export type Found = [from: number, to: number, person: number];

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
/** The last word of a name without its ending and accents ("affine" and "affinis" are one): the same in people_index.py. */
export const stem = (name: string): string => plain(name.trim().split(/\s+/).pop() || "").replace(/(?:ensis|ense|us|um|is|er|on|os|a|e|i)$/, "");
const has = (list: string, one: string, by = " ") => Boolean(one) && `${by}${list}${by}`.includes(by + one + by);
const letters = (s: string) => (plain(s).match(/[a-z]+/g) || []).map((w) => w[0]).join("");

/** Initials as written must be those of the person: "J. L. B. Smith" is not Hugh McCormick Smith, "C. T. Simpson" is Charles Torrey Simpson. */
export function initialsFit(written: string, full: string, surname: string): boolean {
  const w = letters(written), f = letters(plain(full).split(plain(surname))[0]);
  return !w || !f || f.startsWith(w) || w.startsWith(f) || (w.length === 1 && f[0] === w);
}

/** The author of a scientific name: "(Boulenger, 1906)", "Jordan & Gilbert, 1882", "Hubbs & Bonham in Hubbs, 1951". */
export function inAuthority(text: string, x: PeopleIndex, key = "", name = ""): Found[] {
  const year = /\b(1[789]\d\d|20\d\d)\b/.exec(text)?.[1] || "";
  const end = Math.min(...[/\bin\b/, /\b(?:non|nec|not|auct)\b/i, /\b1[789]\d\d\b|\b20\d\d\b/].map((r) => text.search(r)).map((i) => (i < 0 ? text.length : i)));
  const known = stem(name) + " " + year, out: Found[] = [];
  const twice = (last: string) => (plain(text.slice(0, end)).match(new RegExp(`(?<![a-z-])${plain(last).replace(/[^a-z -]/g, ".")}(?![a-z-])`, "g")) || []).length > 1;
  let pair = 0;
  for (const m of text.slice(0, end).matchAll(/[^,，;&()[\]]+/g)) {
    // " and " and " ex " part names as well; both are looked at one after the other
    for (const part of m[0].matchAll(/(?:(?!\s(?:and|et|ex|y|und)\s)[\s\S])+/g)) {
      const raw = part[0].replace(/^\s*(?:and|et|ex|y|und)\s+/, ""), word = raw.trim().replace(/\s\p{Lu}\.$/u, ""); // "Taphorn B.": a second surname
      const cut = /^((?:\p{Lu}[\p{L}]?\.[\s-]?)+)(.+)$/u.exec(word), last = (cut ? cut[2] : word).trim();
      if (last.length < 2) continue;
      const at = m.index! + part.index! + part[0].length - raw.length + raw.indexOf(last), fit: number[] = [];
      const second = plain(last) === "eigenmann" && ++pair === 2;
      for (const [p, surnames, keys, years, names] of x.authors) {
        const rosa = surnames[0].includes("&"), s = rosa ? "Eigenmann" : surnames.find((n) => plain(n) === plain(last));
        if (!s || plain(s) !== plain(last) || (plain(last) === "eigenmann" && rosa !== second)) continue;
        if (cut && !initialsFit(cut[1], x.people[p][0], s)) continue;
        if (has(keys, key) || (name && year && has(names, known, "|"))) fit.unshift(p, p); // on the person's own list: sure
        else if (has(years, year)) fit.push(p);
      }
      if (plain(last) !== "eigenmann" && twice(last)) continue; // "Zhao, Kullander, Kullander & Zhang": which of the two is which cannot be told
      const sure = new Set(fit.filter((p, i) => fit.indexOf(p) !== i)), may = sure.size ? sure : new Set(fit);
      if (may.size === 1) out.push([at, at + last.length, [...may][0]]);
    }
  }
  return out;
}

export interface Label { museum?: string; country?: string; year?: number }

/** Names on a museum's label, separated as museums do it. Only the spellings a person confirmed for that museum; the full name fits any museum. */
export function onLabel(text: string, x: PeopleIndex, where: Label = {}): Found[] {
  const out: Found[] = [];
  const look = (word: string, at: number): boolean => {
    const known = [word, word[0]?.toUpperCase() + word.slice(1)].find((w) => Object.hasOwn(x.labels, w)), rows = known ? x.labels[known] : []; // Paris writes "baudon"
    const fit = new Set(rows.filter(([p, museums, countries, from, to]) => {
      const lived = /(\d{4})\D+(\d{4})/.exec(x.people[p][1]);
      if (where.year && lived && (where.year < Number(lived[1]) + 10 || where.year > Number(lived[2]) + 1)) return false;
      if (countries && !has(countries, where.country || "")) return false;
      if (/^\p{L}{3,}\s+\S+\s+(?:.*\s)?\p{L}{3,}$/u.test(word) && !/^(?:Major|Captain|Colonel|Sir|Lord|Rev|Prof)\b/.test(word)) return true; // three names, the first and last in full: not "Ansorge W J"
      return has(museums, where.museum || "") && (!from || !where.year || (where.year >= from - 10 && where.year <= to + 10));
    }).map(([p]) => p));
    if (fit.size === 1) out.push([at, at + word.length, [...fit][0]]);
    const title = rows.length ? null : /^(?:Dr|Mr|Prof|Professor)\.?\s+/.exec(word); // "Dr Pieter Bleeker", where "Pieter Bleeker" is confirmed; not Mrs or Miss
    return title ? look(word.slice(title[0].length), at + title[0].length) : rows.length > 0;
  };
  for (const m of text.matchAll(/[^|;&]+/g)) {
    const word = m[0].trim(), at = m.index! + m[0].indexOf(word);
    // "S. E. Meek, S. F. Hildebrand": a comma parts people too, but also "Bates, H. W.", so a single word is not looked at
    if (!look(word, at)) for (const c of word.includes(",") ? word.matchAll(/[^,]+/g) : []) { const one = c[0].trim(); if (one.includes(" ")) look(one, at + c.index! + c[0].indexOf(one)); }
  }
  return out;
}

/** The authors at the head of a reference: "Kullander, S. O., Royero, R., & Taphorn, D. C. (1992). Two new species …". Surname, initials and the
 * year have to agree; one initial alone is enough only for the author of the very species (`key`). */
export function inReference(text: string, x: PeopleIndex, key = ""): Found[] {
  const m = /\(?\b(1[789]\d\d|20\d\d)\b/.exec(text), head = m ? text.slice(0, m.index) : "", out: Found[] = [];
  for (const a of head.matchAll(/(?:^|[,;&]\s*|\band\s+)((?:(?:van|von|de|den|der|la|le|du|dos|da)\s+)*\p{Lu}[\p{L}'’-]+(?:\s(?:van|den|de|der|\p{Lu}[\p{L}'’-]+))*),\s*((?:\p{Lu}\.?[\s-]*)+)(?=[,;&(.\s]|$)/gu)) {
    const [whole, surname, initials] = a, fit = new Set<number>();
    for (const [p, surnames, keys, years, names] of x.authors) {
      const s = surnames.find((n) => plain(n) === plain(surname)) || (surnames[0].includes("&") && plain(surname) === "eigenmann" ? "Eigenmann" : "");
      if (!s || !initialsFit(initials, x.people[p][0], s) || letters(initials.replace(/(\p{Lu})/gu, "$1 "))[0] !== letters(x.people[p][0])[0]) continue;
      const own = has(keys, key), year = has(years, m![1]) || names.split("|").some((n) => n.endsWith(` ${m![1]}`));
      const full = (initials.match(/\p{Lu}/gu) || []).length > 1; // "Hubbs, C." of 1957 is the son, not Carl L. Hubbs
      const all = letters(initials) === letters(plain(x.people[p][0]).split(plain(s))[0]); // "Géry, J." has no more names than that
      if (full ? own || year : own ? years || all : all && has(years, m![1])) fit.add(p);
    }
    if (fit.size === 1) { const at = a.index! + whole.indexOf(surname); out.push([at, at + surname.length, [...fit][0]]); }
  }
  return !out.length && m && /^[^.:]{2,80}$/.test(head.replace(/[(\s,]+$/, "")) ? inAuthority(text.slice(0, m.index + 6), x, key) : out; // "Cuvier and Valenciennes, 1850"
}

/** The page of a person: about the names they gave, or about what they collected or drew. */
export const pageOf = (p: Person, role: "author" | "collector"): string => (role === "author" ? p[2] || p[3] : p[3] || p[2]);

/** 2027-01-01: one person, one page, whatever role an address asks for: /collector?who=poll is /ichthyologists?who=poll. "" if nobody has that
 *  id, or if the page asked for is the person's own. Where two people have one id ("day"), the person comes before the group of artists. */
export function pageUnder(x: PeopleIndex | null, id: string, here: string): string {
  const urls = id && x ? x.people.flatMap((p) => p.slice(2).filter((u) => u.endsWith(`?who=${id}`))) : [];
  return urls.some((u) => u.startsWith(`${here}?`)) ? "" : urls.sort((a, b) => Number(a.startsWith("/illustrators")) - Number(b.startsWith("/illustrators")))[0] || "";
}

type Esc = (s: any) => string;
/** The author of a name, as it stands in the source. `key`: the species of our maps; `name`: the scientific name itself, for an old one. */
export const authorHtml = (text: string, esc: Esc, of: { key?: string; name?: string } = {}): string =>
  text ? `<span data-by="author"${of.key ? ` data-key="${esc(of.key)}"` : ""}${of.name ? ` data-name="${esc(of.name)}"` : ""}>${esc(text)}</span>` : "";
/** A scientific name with its author, as GBIF gives it in one piece: "Phractolaemus spinosus Pellegrin, 1925". */
export function nameHtml(text: string, esc: Esc): string {
  const m = /^(\p{Lu}\p{Ll}+(?: \(\p{Lu}\p{Ll}+\))?(?: \p{Ll}[\p{Ll}-]{2,}){1,2}) (?=[(\p{Lu}])/u.exec(text);
  return m ? `${esc(m[0])}${authorHtml(text.slice(m[0].length), esc, { name: m[1] })}` : esc(text);
}
/** The people on a museum's label, as the museum wrote them. */
export const labelHtml = (text: string, esc: Esc, where: Label = {}): string =>
  text ? `<span data-by="label"${where.museum ? ` data-museum="${esc(where.museum)}"` : ""}${where.country ? ` data-country="${esc(where.country)}"` : ""}${where.year ? ` data-year="${where.year}"` : ""}>${esc(text)}</span>` : "";
/** Beside a museum's label that is a button itself: nothing, until the person on it is known; then the way to the page. */
export const asideHtml = (text: string, esc: Esc, where: Label = {}): string => labelHtml(text, esc, where).replace("<span ", "<span data-aside hidden ");
/** A reference. */
export const citedHtml = (text: string, esc: Esc, key = ""): string => (text ? `<span data-by="paper"${key ? ` data-key="${esc(key)}"` : ""}>${esc(text)}</span>` : "");

/** The same at once, for a component that has the index already. */
export function linkedHtml(text: string, found: Found[], x: PeopleIndex | null, esc: Esc, home = "", role: "author" | "collector" = "author"): string {
  let out = "", at = 0;
  for (const [from, to, p] of x ? found : []) {
    out += `${esc(text.slice(at, from))}<a class="person-link" href="${esc(home + pageOf(x!.people[p], role))}">${esc(text.slice(from, to))}</a>`;
    at = to;
  }
  return out + esc(text.slice(at));
}

export function find(kind: string, text: string, of: Record<string, string | undefined>, x: PeopleIndex): Found[] {
  if (kind === "label") return onLabel(text, x, { museum: of.museum, country: of.country, year: Number(of.year) || 0 });
  return kind === "paper" ? inReference(text, x, of.key) : inAuthority(text, x, of.key, of.name);
}

const TAKEN = "a, button, summary, label, select, option"; // a link in a link would take the place of what a click does there

function link(root: any, x: PeopleIndex): void {
  const here = typeof window === "undefined" ? "" : window.location.pathname + window.location.search;
  for (const el of root.querySelectorAll("[data-by]:not([data-known])")) {
    el.setAttribute("data-known", ""); // looked at, whether somebody was found or not
    if (el.closest(TAKEN) || el.childNodes.length !== 1 || el.firstChild.nodeType !== 3) continue;
    const text = el.textContent as string, kind = el.dataset.by, out: any[] = [], had = new Set<string>();
    let at = 0;
    const aside = el.hasAttribute("data-aside");
    for (const [from, to, n] of find(kind, text, el.dataset, x)) {
      const p = x.people[n], url = pageOf(p, kind === "label" ? "collector" : "author");
      if (!url || had.has(url) || here === url) continue; // nobody twice in one place, and no link to the page one is on
      had.add(url);
      const a = document.createElement("a");
      a.href = url; a.className = "person-link"; a.title = p[1] ? `${p[0]} (${p[1]})` : p[0]; a.textContent = aside ? `About ${p[0]}` : text.slice(from, to);
      if (window.top !== window) { a.target = "_blank"; a.rel = "noopener"; } // in an embed the page opens beside it
      out.push(aside ? " " : text.slice(at, from), a);
      at = to;
    }
    if (out.length) { el.replaceChildren(...out, aside ? "" : text.slice(at)); el.hidden = false; }
  }
}

let load: Promise<PeopleIndex | null> | null = null;
export const peopleIndex = (): Promise<PeopleIndex | null> => (load ??= fetchWithin("/people-index.json").then((r) => (r.ok ? r.json() : null)).then((d: any): PeopleIndex | null => (d && Array.isArray(d.people) && Array.isArray(d.authors) && d.labels ? d : null)).catch(() => null)
  .then((d) => { if (!d) setTimeout(() => { load = null; }, 30000); return d; })); // without it every text stays as it was; asked again after a while

const watched = new WeakSet<any>();
/** Links the people in `root` now and whenever something is added. The index is read only when the page has a name to look up. */
export function watchPeople(root: any): void {
  if (!root || watched.has(root)) return;
  watched.add(root);
  let due = false;
  const run = async () => {
    due = false;
    if (!root.querySelector("[data-by]:not([data-known])")) return;
    const x = await peopleIndex();
    if (x) link(root, x);
  };
  new MutationObserver(() => { if (!due) { due = true; setTimeout(run, 60); } }).observe(root, { childList: true, subtree: true });
  void run();
}

if (typeof document !== "undefined" && document.querySelector('script[src="/assets/people.js"]')) watchPeople(document.querySelector("main") || document.body);
