import test from "node:test";
import assert from "node:assert/strict";
import { beginningsFile, leadOf, lineageHtml, reachedHtml, stripHtml, type Beginning } from "../src/frontend/reached.ts";
import type { PeopleIndex } from "../src/frontend/people.ts";

const esc = (s: any) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const fish = (name: string, authorship: string) => ({ key: "K1", name, authorship, records: 12, basins: 1 });

const index = (rows: [string, string, string][]): PeopleIndex => ({ v: "t", people: rows.map(([n, u]) => [n, "", u, ""]), authors: rows.map(([, , s], i) => [i, [s], "K1", "", ""]), labels: {} });

test("a giver is not a collector, and the museum's year is not that of the catch", () => {
  const b: Beginning = { t: "Syntype", m: "NHMUK", c: 3, w: "Leiut R. Gardiner", d: 1, who: ["gardner", "R. D. Gardner"], e: 1910, p: "Okwoga", g: 7, n: "1910.9.7.2-4", o: "Fundulus gardneri", was: ["Fundulus", "Aphyosemion"] };
  const html = stripHtml(b, fish("Fundulopanchax gardneri", "(Boulenger, 1911)"), {}, esc);
  assert.match(html, /By 1910<\/span>.*Given by <strong><a href="\/collector\?who=gardner">R\. D\. Gardner/);
  assert.doesNotMatch(html, /Collected by/);
  assert.match(html, /In the museum by 1910, named in 1911\./);
  assert.match(html, /The year is when the museum entered it/);
  assert.match(html, /as <em>Fundulus gardneri<\/em>/);
  assert.match(html, /Also placed in <em>Fundulus<\/em> and <em>Aphyosemion<\/em> at one time/);
});

test("a withheld place has no place, number or link", () => {
  const html = stripHtml({ t: "Holotype", m: "USNM", w: "A. B", y: 1960, x: 1, p: "secret creek", g: 99, n: "USNM 5", land: "NG" }, fish("A b", "C, 1962"), { country: () => "Nigeria" }, esc);
  assert.doesNotMatch(html, /secret|gbif\.org|USNM 5/);
  assert.match(html, /Nigeria/);
  assert.match(html, /Collected in 1960 and named two years later\./);
});

test("unknown steps are left out, and nothing is said where nothing is known", () => {
  const people = index([["Theodore Gill", "/ichthyologists?who=gill", "Gill"]]);
  assert.equal(stripHtml({}, fish("Epiplatys sexfasciatus", "Gill, 1862"), {}, esc), "");
  const html = stripHtml({}, fish("Epiplatys sexfasciatus", "Gill, 1862"), { people }, esc);
  assert.match(html, /no type specimen/);
  assert.doesNotMatch(html, /Collected|Kept in/);
  assert.match(html, /Named by <strong><a href="\/ichthyologists\?who=gill">Theodore Gill/);
  assert.equal(reachedHtml(undefined, fish("A b", "C, 1900"), {}, esc), "");
  assert.equal(leadOf({ t: "Type" }, 1900), "");
  assert.match(leadOf({ t: "Syntype", y: 1875 }, 1875), /same year, 1875/);
});

test("of two authors only one has a page: the text stays as written, with a link on that one", () => {
  const people = index([["Carl H. Eigenmann", "/ichthyologists?who=eigenmann", "Eigenmann"]]);
  const html = stripHtml({}, fish("A b", "(Eigenmann & Fisher, 1914)"), { people }, esc);
  assert.match(html, /<strong><a class="person-link" href="\/ichthyologists\?who=eigenmann">Eigenmann<\/a> &amp; Fisher<\/strong>/);
  assert.match(html, /in another genus than today’s/);
});

test("merged and split: forms of one species stand together, and only species on a map have a link", () => {
  const b: Beginning = { in: [["Haplochilus rubropunctatus", "Steindachner, 1867"]], out: [["infrafasciatus", "Günther, 1866", "Epiplatys infrafasciatus", "6FV28"], ["petersii", "Sauvage, 1882", "Nimbapanchax petersi", ""], ["rathkei", "Radda, 1970", "Epiplatys infrafasciatus", "6FV28"]] };
  const html = lineageHtml(b, fish("Epiplatys sexfasciatus", "Gill, 1862"), {}, esc);
  assert.equal(html.split("species=6FV28").length, 2);
  assert.match(html.replace(/<\/?span[^>]*>/g, ""), /<em>infrafasciatus<\/em> Günther, 1866 and <em>rathkei<\/em> Radda, 1970/);
  assert.match(html, /<li><em>Nimbapanchax petersi<\/em>/);
  assert.match(html, /not when it was merged or split/);
  const many = lineageHtml({ in: Array.from({ length: 11 }, (_, i) => [`A n${i}`, "B, 1900"] as [string, string]) }, fish("A b", "C, 1899"), {}, esc);
  assert.match(many, /3 more names/);
  assert.doesNotMatch(many, /Split from it|rs-out/);
});

test("a genus that honors somebody is not the species", () => {
  const html = stripHtml({ genus: [["George Albert Boulenger", "/ichthyologists?who=boulenger", "Boulengerochromis", "Pellegrin, 1904"]] }, fish("Boulengerochromis microlepis", "(Boulenger, 1899)"), {}, esc);
  assert.match(html.replace(/<\/?span[^>]*>/g, ""), /The genus <em>Boulengerochromis<\/em> \(Pellegrin, 1904\) honors <a [^>]*>George Albert Boulenger<\/a>/);
  assert.doesNotMatch(html, /[Nn]amed after/);
});

test("the file of a species", () => assert.equal(beginningsFile("6G6RC"), "/beginnings/C.json"));

test("found before the type specimen: a sender is not its collector", () => {
  const b: Beginning = { t: "Holotype", m: "USNM", w: "H. Axlerod", land: "BR", p: "Brazil: Porto Velho", g: 5, n: "USNM 164483", o: "Cheirodon axelrodi",
    found: { y: 1953, by: "Harald Sioli", place: "Upper Rio Negro, Brazil", note: "A letter.", sources: [["A", "https://a.example/"]], sent: { when: "February 1956", by: ["Herbert R. Axelrod", "/collector?who=axelrod"], note: "From a dealer.", sources: [["B", "https://b.example/"]] } } };
  const html = stripHtml(b, fish("Paracheirodon axelrodi", "(Schultz, 1956)"), { country: () => "Brazil" }, esc);
  assert.match(html, /Found by 1953 and named three years later\./);
  assert.match(html, /1953<\/span><div class="rs-what">Found by <strong>Harald Sioli<\/strong>/);
  assert.match(html, /February 1956<\/span>.*Kept in .*Sent by <a href="\/collector\?who=axelrod">Herbert R\. Axelrod<\/a>/);
  assert.match(html, /Place on the label: Brazil: Porto Velho</);
  assert.doesNotMatch(html, /Collected|Axlerod|By 1956/);
  assert.equal(html.match(/<li>/g)!.length, 4);
});

test("a misspelled collector is shown right, with the museum's spelling under it", () => {
  const two = stripHtml({ t: "Holotype", m: "USNM", w: "H. Axlerod & Riese", y: 1964 }, fish("Axelrodia riesei", "Géry, 1966"), {}, esc);
  assert.match(two, /Collected by <strong>H\. Axelrod &amp; Riese<\/strong>.*The museum’s record spells it “H\. Axlerod &amp; Riese”\./);
  const page = stripHtml({ t: "Holotype", m: "USNM", w: "H. Axlerod", who: ["axelrod", "Herbert R. Axelrod"], y: 1973 }, fish("A b", "C, 1973"), {}, esc);
  assert.match(page, />Herbert R\. Axelrod<\/a>.*spells it “H\. Axlerod”/);
});
