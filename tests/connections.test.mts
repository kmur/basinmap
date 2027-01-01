import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { connectionsHtml, eponymsHtml, firstHtml, type Ties } from "../src/frontend/connections.ts";
import { attributedTo, labeled, stripHtml } from "../src/frontend/reached.ts";

const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const fish = (s: string) => `<em>${s}</em>`;
const today = { key: "X", name: "Aa bb", authorship: "Smith, 1911", records: 1, basins: 1 };

test("links of one kind stand together, each with its source; nobody without a page is linked", () => {
  const html = connectionsHtml({ links: [{ k: "led by", n: "A. Quill", w: "alone" }, { k: "drew for", n: "B <b>", u: "/collector?who=b", s: [["A book", "https://example.org/1"]] }, { k: "drew for", n: "C", u: "/collector?who=c" },
    { p: "D. Dee", k: "was taught by", n: "E", u: "/ichthyologists?who=e" }] }, esc);
  assert.equal(html.match(/<dt>/g)!.length, 3);
  assert.match(html, /<dt>Drew for<\/dt>/);
  assert.match(html, /D\. Dee was taught by/);
  assert.match(html, /<li>A\. Quill: <span/);
  assert.doesNotMatch(html, /<b>/);
  assert.equal(connectionsHtml(undefined, esc), "");
});

test("links found by a rule say what they rest on", () => {
  assert.match(connectionsHtml({ links: [{ k: "named species collected by", n: "A", w: "3 species", d: 1 }] }, esc), /did not check every specimen/);
  assert.doesNotMatch(connectionsHtml({ links: [{ k: "led by", n: "A" }] }, esc), /did not check/);
  const many = (n: number) => connectionsHtml({ links: Array.from({ length: n }, (_, i) => ({ k: "taught", n: `P${i}` })) }, esc);
  assert.match(many(7), /2 more<\/summary>/);
  assert.doesNotMatch(many(6), /<details/);
  assert.equal(many(7).match(/<li>/g)!.length, 7);
});

test("a giver is not called a collector", () => {
  assert.match(firstHtml({ first: [["Aa bb", "X", 1]] }, "Quill", esc, fish), /gave it, not as the collector/);
  assert.match(firstHtml({ first: [["Aa bb", "X", 1], ["Aa cc", "Y"]] }, "Quill", esc, fish), /or as giver where marked/);
  assert.equal(firstHtml({ links: [] }, "Quill", esc, fish), "");
});

test("whom Bionomia names as the collector, with the source beside the name", () => {
  assert.equal(attributedTo(undefined, "", esc), "");
  const there = attributedTo([["Bruno Tarnwater", "Q9"]], "", esc), here = attributedTo([["Ada Quillfeather", "Q8", "/collector?who=ada"]], "https://x.org", esc);
  assert.match(there, /^<a href="https:\/\/bionomia\.net\/Q9"[^>]*>Bruno Tarnwater ↗<\/a>, according to Bionomia$/);
  assert.match(here, /^<a href="https:\/\/x\.org\/collector\?who=ada">Ada Quillfeather<\/a>, according to <a href="https:\/\/bionomia\.net\/Q8"/);
  assert.match(firstHtml({ first: [["Aa bb", "X", 2]] }, "Quill", esc, fish), /according to Bionomia[^]*as collector\. /);
  assert.match(stripHtml({ t: "Holotype", w: "B. Tarnwater", at: [["Bruno Tarnwater", "Q9"]] }, today, {}, esc), /<strong>B\. Tarnwater<\/strong><\/div><div class="rs-more"><a href="https:\/\/bionomia/);
});

test("the people on a label lead to their pages", () => {
  assert.equal(labeled("S. Meek", [["S. Meek", "Seth Eugene Meek", "/m"]], "", esc), '<a href="/m">Seth Eugene Meek</a>');
  assert.equal(labeled("S. Meek, X. Unknown & C. Gilbert", [["S. Meek", "Seth Eugene Meek", "/m"], ["C. Gilbert", "Charles Henry Gilbert", "/g"]], "", esc), '<a href="/m">S. Meek</a>, X. Unknown &#38; <a href="/g">C. Gilbert</a>');
  const b = { t: "Holotype", w: "Louis Agassiz", who: ["thayer", "Thayer Expedition"] as [string, string], by: [["Louis Agassiz", "Louis Agassiz", "/ichthyologists?who=agassiz"]] as [string, string, string][] };
  const html = stripHtml(b, today, {}, esc);
  assert.match(html, /who=agassiz/);
  assert.match(html, /who=thayer">Thayer Expedition/); // the expedition is not lost
});

test("what the pages show has an address on the site and no unreviewed word", () => {
  const doc = JSON.parse(readFileSync(new URL("../src/frontend/data/connections.json", import.meta.url), "utf8")) as { pages: Record<string, Ties>; specimens: Record<string, [string, string, string][]> };
  for (const [page, ties] of Object.entries(doc.pages)) for (const t of ties.links || []) {
    assert.ok(t.u !== page, page);
    if (/^https:/.test(t.u || "")) assert.match(t.u!, /^https:\/\/bionomia\.net\/Q\d+$/);
    else if (t.u?.startsWith("/?report=species&species=")) continue; // a species report tells it with the first specimen
    else if (t.u) assert.ok(doc.pages[t.u]?.links?.some((x) => x.u === page), `${t.u} does not lead back to ${page}`);
  }
  assert.ok(Object.keys(doc.specimens).length > 1500);
});

test("a genus named after somebody is no species named after them, and a name no longer in use does not pass its honor on", () => {
  const read = (n: string) => JSON.parse(readFileSync(new URL(`../src/frontend/data/${n}.json`, import.meta.url), "utf-8"));
  const text = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
  const b = read("ichthyologist-boulenger"), berk = read("collectors").people.find((p: any) => p.id === "berkenkamp");
  const boulenger = text(eponymsHtml(b.after, b.name, b.short, esc, fish)), berkenkamp = text(eponymsHtml(berk.after, berk.name, berk.short, esc, fish));
  const [species, genera] = boulenger.split("Genera");
  assert.match(genera, /Boulengerochromis .*named by Pellegrin, 1904/);
  assert.match(genera, /Boulengeromyrus/);
  assert.doesNotMatch(species, /knoepffleri|microlepis/);
  assert.match(berkenkamp.split("Names no longer in use")[1], /Epiplatys berkenkampi .*Neumann, 1978.*Epiplatys ansorgii/);
  // Nobody is said to have honored somebody through today's name of the species, or through its genus
  const links = JSON.parse(readFileSync(new URL("../data-pipeline/registry/relations.json", import.meta.url), "utf-8")).relations as any[];
  const honored = (from: string, to: string) => links.filter((r) => r.from === from && r.to === to).map((r) => r.type).filter((t: string) => t.endsWith("-after"));
  assert.deepEqual(honored("bm-0056", "bm-0027"), []); // Boulenger, Berkenkamp: Epiplatys ansorgii
  assert.deepEqual(honored("bm-0064", "bm-0076"), []); // Regan, Cope: Copella arnoldi
});
