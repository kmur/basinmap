import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fits, museumHtml, museumName, publicationHtml } from "../src/frontend/registrypages.ts";
import { stripHtml } from "../src/frontend/reached.ts";

const esc = (s: any) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
const read = (n: string) => JSON.parse(readFileSync(new URL(`../src/frontend/data/${n}.json`, import.meta.url), "utf8"));
const pages = read("registry-pages"), ties = read("connections").pages;
const museum = (id: string) => ({ id, ...pages.museums[id], ties: ties[`/museum?id=${id}`] }), paper = (id: string) => ({ id, ...pages.publications[id], ties: ties[`/publication?id=${id}`] });

test("one row makes the link on both pages: the author, the publication, the museum and the jar", () => {
  const poll = ties["/ichthyologists?who=poll"].links, bp = publicationHtml(paper("bp-0002"), esc), bm = museumHtml(museum("bm-0305"), esc);
  assert.ok(poll.some((t: any) => t.k === "wrote" && t.u === "/publication?id=bp-0002") && poll.some((t: any) => t.k === "worked at" && t.u === "/museum?id=bm-0305"));
  assert.match(bp, /By <a href="\/ichthyologists\?who=poll">Max Poll<\/a>, 1949/);
  assert.match(bp, /First described<\/dt>.*Holotype of Lamprologus toae, Vert\.P\.114173/s);
  assert.match(bm, /Was the workplace of<\/dt>.*Max Poll/s);
  assert.match(bm, /is a type specimen of<\/dt>.*Neolamprologus toae/s);
});

test("a journey leads to its results, and they lead back", () => {
  assert.ok(ties["/collector?who=haseman"].links.some((t: any) => t.k === "results published in" && t.u === "/publication?id=bp-0013"));
  assert.match(publicationHtml(paper("bp-0013"), esc), /Reports results of<\/dt>.*Haseman’s Carnegie Museum Expedition/s);
});

test("what is counted says so, and an author is not called a collector", () => {
  assert.match(museumHtml(museum("bm-0305"), esc), /not from the whole collection/);
  assert.match(publicationHtml(paper("bp-0020"), esc), /need not have collected the specimens/);
  assert.match(publicationHtml(paper("bp-0005"), esc), /Species first described here.*Mastacembelus albomaculatus.*can be incomplete/s);
});

test("two museums of one name are told apart by their city", () => {
  const names = Object.values(pages.museums).map((m: any) => museumName(m));
  assert.equal(new Set(names).size, names.length);
});

test("the lists are searched by name, place, code, author and year", () => {
  assert.ok(fits(museum("bm-0305"), "tervuren rmca") && fits(museum("bm-0305"), "belgium") && !fits(museum("bm-0305"), "london"));
  assert.ok(fits(paper("bp-0002"), "poll 1949") && !fits(paper("bp-0002"), "poll 1950"));
});

test("a species report leads to the museum and the publication, from an embed too", () => {
  const html = stripHtml({ t: "Holotype", m: "RMCA", mu: ["bm-0305", "x"], pub: ["bp-0002", "Deuxième série", 1949] }, { key: "46K47", name: "Neolamprologus toae", authorship: "(Poll, 1949)", records: 3, basins: 1 }, { home: "https://basinmap.org" }, esc);
  assert.match(html, /Kept in <strong><a href="https:\/\/basinmap\.org\/museum\?id=bm-0305">/);
  assert.match(html, /in <a href="https:\/\/basinmap\.org\/publication\?id=bp-0002">Deuxième série<\/a>, 1949/);
});
