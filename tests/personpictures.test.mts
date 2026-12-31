import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { drawnHtml, portraitHtml, worksHtml } from "../src/frontend/personpictures.ts";

const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const read = (f: string) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), "utf8"));
const site = read("src/frontend/data/people-pictures.json").people, hand = read("data-pipeline/people-pictures.json").people;
const row = (s: string, a?: 1) => ({ who: { id: "green", name: "J. Green", short: "Green" }, f: [s, "K", "Cichlids", 1, "p1", 500, 300, "Cichlidae"] as any, ...(a ? { a } : {}) });

test("a portrait says what it is, where it is from and its rights", () => {
  const html = portraitHtml({ name: "A <b>", portrait: { img: "/portraits/x.jpg", w: 5, h: 6, what: "Painting, 1800", from: "A museum", rights: "CC BY 4.0", rightsUrl: "https://example.org/r", url: "https://example.org/f" } }, esc);
  assert.match(html, /Painting, 1800\. A museum\. <a href="https:\/\/example\.org\/r"/);
  assert.doesNotMatch(html, /<b>/);
  assert.equal(portraitHtml({ name: "A" }, esc), "");
});

test("books are listed, and drawings are told from specimens", () => {
  assert.equal(worksHtml({ short: "A" }, esc), "");
  assert.match(worksHtml({ short: "A", works: [["B", "https://www.biodiversitylibrary.org/page/1"]] }, esc), /Biodiversity Heritage Library/);
  assert.equal(drawnHtml({ short: "A" }, esc), "");
  const html = drawnHtml({ short: "Bates", drawn: [row("Aa batesii", 1), ...Array.from({ length: 8 }, (_, i) => row(`Bb c${i}`))] }, esc);
  assert.match(html, /9 species named after Bates or named by Bates/);
  assert.match(html, /3 more species/);
  assert.match(html, /not always the specimen/);
  assert.match(drawnHtml({ short: "A", drawn: [row("Aa b")] }, esc), /One species named by A,/);
});

test("every portrait chosen is there, with a reason for its rights, and belongs to a page", () => {
  assert.deepEqual(Object.keys(site), Object.keys(hand));
  const ids: Record<string, Set<string>> = { ichthyologists: new Set(read("src/frontend/data/ichthyologists.json").people.map((p: any) => p.id)), illustrators: new Set(read("src/frontend/data/illustrators.json").people.map((p: any) => p.id)), collector: new Set(read("data-pipeline/killi_collectors.json").people.map((p: any) => p.id)) };
  for (const [key, p] of Object.entries<any>(hand)) {
    const [page, id] = key.split(":");
    assert.ok(ids[page].has(id), key);
    for (const [title, url] of p.works || []) assert.ok(title && /^https:\/\//.test(url), key);
    if (!p.file) continue;
    assert.ok(["maker", "printed", "age", "given"].includes(p.why), key);
    assert.equal(p.why === "given", Boolean(p.license), key); // a free license needs its name and address
    assert.ok(existsSync(new URL(`../src/frontend${site[key].portrait.img}`, import.meta.url)), key);
    assert.match(site[key].portrait.url, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
  }
});

test("the pages of the best-known people no longer rest on Wikipedia alone", () => {
  const people = [...read("data-pipeline/ichthyologists.json").people, ...read("data-pipeline/killi_collectors.json").people];
  for (const id of ["boulenger", "agassiz", "trewavas", "bates", "ansorge", "guenther", "cuvier", "valenciennes", "bleeker", "eigenmann", "regan", "day", "steindachner", "jordan", "pellegrin", "poll", "bloch", "cope", "hamilton", "linnaeus"])
    assert.ok(people.find((p) => p.id === id).sources.some(([, u]: [string, string]) => !/wikipedia\.org/.test(u)), id);
});
