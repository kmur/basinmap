import test from "node:test";
import assert from "node:assert/strict";
import { askTaxa } from "../src/frontend/asktaxa.ts";
import { otherHits, rankHits, sureHit, withGuesses } from "../src/frontend/crosssearch.ts";
import { buildTaxonEntries, searchTaxa } from "../src/frontend/explore.ts";
import { SOURCES, allCodes, codeNote, codesOf, findCode, readCode } from "../src/frontend/fishcodes.ts";
import { speciesItems } from "../src/frontend/globalsearch.ts";
import { speciesInMaps } from "../src/frontend/mappicker.ts";

const row = (key: string, name: string, occurrence_count = 5) => ({ key, name, genus: name.split(" ")[0], family: "F", occurrence_count });
const entries = buildTaxonEntries({ species: [row("1", "Hypancistrus zebra", 40), row("2", "Baryancistrus demantoides"), row("3", "Hemiancistrus subviridis"), row("4", "Corydoras aeneus", 900), row("5", "Hoplisoma eversi")] },
  { aliases: { "corydoras eversi": "5" } });
const found = (q: string) => searchTaxa(entries, q, 5).map((e) => `${e.kind} ${e.label}`);

test("the ways people write a number", () => {
  for (const q of ["L46", "l046", "L-046", "L 46", "L-number 46", " l.46 ", "Hypancistrus L46", "Hypancistrus sp. L046", "pleco L46"]) assert.equal(readCode(q), "L046", q);
  assert.deepEqual(["LDA25", "lda 025", "cw10", "CW-010", "C65", "Corydoras sp. CW010", "L10a"].map(readCode), ["LDA025", "LDA025", "CW010", "CW010", "C065", "CW010", "L010a"]);
  for (const q of ["", "L", "46", "L46 zebra", "Lake L46", "C1234", "L0", "LG12", "cw", "Lota", "17090011"]) assert.equal(readCode(q), "", q);
});

test("the tables: each number well formed, in one table, with known sources", () => {
  const codes = allCodes();
  assert.ok(codes.length > 540, String(codes.length));
  for (const c of codes) {
    assert.match(c.code, /^(L|LDA|C|CW)\d{3}[a-d]?$/);
    assert.equal(readCode(c.code), c.code);
    assert.equal([c.named.length, c.maybe.length, c.genus].filter(Boolean).length, 1, c.code);
    assert.ok(c.sources.length && c.sources.every((s) => SOURCES[s]), c.code);
    for (const n of [...c.named, ...c.maybe]) assert.match(n, /^[A-Z][a-z]+ [a-z]+$/);
  }
});

test("a number opens its species, and a list's name gives way to a paper", () => {
  assert.deepEqual(found("L46"), ["species Hypancistrus zebra"]);
  assert.match(searchTaxa(entries, "L46", 5)[0].hint!, /^aquarium number L046 \(Wikipedia, Wikidata\)$/);
  assert.deepEqual(found("L200"), ["species Baryancistrus demantoides", "species Hemiancistrus subviridis"]);
  assert.match(searchTaxa(entries, "L200", 5)[0].hint!, /used for 2 species/);
  assert.deepEqual(found("C65"), ["species Hoplisoma eversi"], "under the genus the map has it in");
  assert.deepEqual(findCode("L66")!.named, ["Hypancistrus seideli"]);
  assert.deepEqual(findCode("L18a")!.named, ["Baryancistrus xanthellus"]);
});

test("a number without a species says so: may be, only a genus, unknown", () => {
  assert.match(searchTaxa(entries, "L173", 5)[0].hint!, /^L173 may be this fish, not settled/);
  assert.deepEqual(found("L4"), ["genus Hypancistrus"]);
  assert.match(searchTaxa(entries, "CW10", 5)[0].hint!, /^CW010: no species name yet in our sources, only the genus Osteogaster, split from Corydoras/);
  assert.deepEqual(found("L500"), []);
  assert.match(codeNote("L500"), /do not say which fish/);
  assert.match(codeNote("CW101"), /^CW101 is Brochis bodrocki .*no map here has yet/);
  assert.match(codeNote("L68"), /no genus yet/);
  assert.equal(codeNote("zebra"), "");
});

test("in the search boxes", () => {
  const groups = [{ id: "siluriformes", title: "Catfishes", entries }, { id: "default", title: "Killifish", entries: buildTaxonEntries({ species: [row("9", "Aphyosemion australe")] }, {}) }];
  const hits = withGuesses(rankHits(otherHits(groups, searchTaxa, "L46", 8, 99), "L46"), groups, "L46");
  assert.ok(sureHit(hits[0], "L46"));
  const item = speciesItems(speciesInMaps(hits, 6), "default", (id, kind, label) => `${id}/${kind}/${label}`, 6)[0];
  assert.deepEqual([item.label, item.act.url, item.guess], ["Hypancistrus zebra", "siluriformes/species/Hypancistrus zebra", undefined]);
  assert.match(item.detail, /^aquarium number L046 .* on Catfishes$/);
  const ask = askTaxa("L46", { indexes: groups, search: searchTaxa, country: (c: string) => c } as any);
  assert.equal(ask[0].label, "Hypancistrus zebra");
  assert.match(ask[0].detail, /aquarium number L046/);
  assert.equal(ask[0].sure, true);
});

test("a species' numbers for its card, by an older name too", () => {
  assert.deepEqual(codesOf(["Hypancistrus zebra"]).codes, ["L046", "L098"]);
  const x = codesOf(["Hoplisoma xinguensis", "Corydoras xinguensis"]);
  assert.deepEqual([x.codes[0], x.sources[0].url], ["C055", "https://en.wikipedia.org/wiki/Corydoras_xinguensis"]);
  assert.deepEqual(codesOf(["Salmo trutta"]).codes, []);
});
