// 2026-12-27: a genus name on a page leads to /genus?name=<genus>, the list of its species. Pages without a map load this as a
// script of their own, the app calls watchGenera() on a species report. In italics every genus we know is linked, also the first
// word of a species name that has no link itself; in running text only the first mention in a paragraph, and only genera in use.
// The names: /genus-names.json, cut from genera.json by build_dist.py. Unit-tested in tests/genus.test.mts.
import { fetchWithin } from "./fetchwithin.ts";

export interface GenusNames { now: Set<string>; old: Set<string>; killi?: Set<string> } // killi: genera whose history /killi-names tells
export interface Piece { text: string; genus?: string }

export const genusUrl = (name: string, home = "") => `${home}/genus?name=${encodeURIComponent(name)}`;
export const parseNames = (doc: any): GenusNames => ({ now: new Set(String(doc?.now || "").split(" ").filter(Boolean)), old: new Set(String(doc?.old || "").split(" ").filter(Boolean)),
  killi: new Set(String(doc?.killi || "").split(" ").filter(Boolean)) });

/** Genera that are also people or countries: linked in italics only. */
const ALSO_WORDS = new Set(["Argentina", "Dario", "Eschmeyer", "Peter", "Rita"]);

/** "Rivulus", "Rivulus hartii": the genus and what follows it; null when the italics hold something else. */
export function inItalics(text: string, names: GenusNames): Piece[] | null {
  const m = /^(\s*)([A-Z][a-z]{2,}(?:-[a-z]+)?)((?:\s[\s\S]*)?)$/.exec(text);
  if (!m || !(names.now.has(m[2]) || names.old.has(m[2])) || !/^\s*$|^\s+(?:sp\.|cf\.|aff\.|spp\.|[a-z-]{2,})/.test(m[3])) return null;
  return [{ text: m[1] }, { text: m[2], genus: m[2] }, { text: m[3] }].filter((p) => p.text);
}

/** Running text cut at the genera in it; `had` holds those already linked in the paragraph. */
export function inProse(text: string, names: GenusNames, had: Set<string>): Piece[] | null {
  const out: Piece[] = [];
  let at = 0;
  for (const m of text.matchAll(/\b[A-Z][a-z]{3,}\b/g)) {
    if (!names.now.has(m[0]) || ALSO_WORDS.has(m[0]) || had.has(m[0])) continue;
    had.add(m[0]);
    if (m.index! > at) out.push({ text: text.slice(at, m.index) });
    out.push({ text: m[0], genus: m[0] });
    at = m.index! + m[0].length;
  }
  if (!out.length) return null;
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}

// inside these a link would be a link in a link, or take the place of what a click does there
const TAKEN = "a, button, summary, label, select, option, textarea, input, h1, h2, h3, svg, .card, [data-no-genus]";

function put(node: any, pieces: Piece[]): void {
  node.replaceWith(...pieces.map((p) => {
    if (!p.genus) return document.createTextNode(p.text);
    const a = document.createElement("a");
    a.href = genusUrl(p.genus);
    a.className = "genus-link";
    a.title = `The genus ${p.genus}: all its species`;
    a.textContent = p.text;
    return a;
  }));
}

function link(root: any, names: GenusNames): void {
  for (const el of root.querySelectorAll("em, i")) {
    if (el.childNodes.length !== 1 || el.firstChild.nodeType !== 3 || el.closest(TAKEN)) continue;
    const pieces = inItalics(el.textContent, names);
    if (pieces) put(el.firstChild, pieces);
  }
  for (const p of root.querySelectorAll("p")) {
    if (p.closest(TAKEN)) continue;
    const had = new Set<string>([...p.querySelectorAll(".genus-link")].map((a: any) => a.textContent));
    const texts: any[] = [], walk = document.createTreeWalker(p, 4);
    while (walk.nextNode()) texts.push(walk.currentNode);
    for (const t of texts) {
      if (t.parentElement.closest(TAKEN) || t.parentElement.closest("em, i")) continue;
      const pieces = inProse(t.data, names, had);
      if (pieces) put(t, pieces);
    }
  }
}

let load: Promise<GenusNames> | null = null;
/** 2027-01-01: every genus by name, read once a page; null when it cannot be read. */
export function genusNames(): Promise<GenusNames | null> {
  load ??= fetchWithin("/genus-names.json").then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).then(parseNames);
  return load.catch(() => { load = null; return null; });
}
const watched = new WeakSet<any>();
/** Links the genera in `root` now and whenever something is added to it. */
export function watchGenera(root: any): void {
  if (!root || watched.has(root)) return;
  watched.add(root);
  void genusNames().then((names) => {
    if (!names) { watched.delete(root); return; } // without the names the page stays as it was
    let due = false;
    const run = () => { due = false; link(root, names); };
    new MutationObserver(() => { if (!due) { due = true; setTimeout(run, 60); } }).observe(root, { childList: true, subtree: true });
    run();
  });
}

if (typeof document !== "undefined" && document.querySelector('script[src="/assets/genuslinks.js"]')) watchGenera(document.querySelector("main") || document.body);
