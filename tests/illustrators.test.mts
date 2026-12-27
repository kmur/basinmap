import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { drawnOn, drewHtml, fishThumb, fishesDrawn, isKind, joined, kinds, figure, finding, sheets, speciesDrawn, waters, whatIs } from "../src/frontend/drawings.ts";
import { largeUrl, viewerCaptionHtml } from "../src/frontend/photoviewer.ts";
import type { Card, Drawing, Illustrator } from "../src/frontend/drawings.ts";

const one = (x: Partial<Drawing>): Drawing => ({ id: "a", fish: [{ lib: "Loricaria" }], no: "ARC_1", url: "https://example.org/1", img: "/a.jpg", w: 4, h: 3, ...x });
const cichla = { s: "Cichla temensis", k: "X1" };
const rows = [one({ fish: [cichla], as: "Sarabiana", date: "1865-08-23", place: "Porto de Moz" }), one({ id: "b", fish: [cichla, { s: "Heros efasciatus", lib: "Heros" }] }), one({ id: "c", date: "1865-09" })];
const holder = { name: "Someone", holder: "Library", rights: "Public domain", rightsUrl: "https://example.org/r" };

test("a date says no more than the catalogue", () => {
  assert.deepEqual(["1865-08-23", "1865-08", "1865", "", "1823/1829"].map(drawnOn), ["23 August 1865", "August 1865", "1865", "", "1823 to 1829"]);
});
test("drawings are found by old name, today's name, place and date", () => {
  assert.deepEqual(finding(rows, "temensis").map((d) => d.id), ["a", "b"]);
  assert.deepEqual(finding(rows, "sarabiana moz").map((d) => d.id), ["a"]);
  assert.deepEqual(finding(rows, "loricaria september").map((d) => d.id), ["c"]);
  assert.equal(finding(rows, "").length, 3);
});
test("a sheet counts for each species on it, and a genus for none", () => {
  assert.deepEqual(speciesDrawn(rows).map((x) => [x.s, x.n]), [["Cichla temensis", 2], ["Heros efasciatus", 1]]);
  assert.match(whatIs(rows[2]), /a fish of the genus <em>Loricaria/);
  assert.match(whatIs(one({ fish: [{ lib: "Loricariidae" }] })), /family Loricariidae/);
});
test("a figure names the holder, number and rights, and escapes labels", () => {
  const html = figure(one({ as: "<b>", words: "<i>" }), holder);
  assert.ok(!html.includes("<b>") && !html.includes("<i>"));
  for (const s of ["Library, ARC_1", "Public domain", "https://example.org/r"]) assert.ok(html.includes(s), s);
});
test("the species report shows a few sheets and says how many there are", () => {
  const html = drewHtml([{ id: "x", name: "Someone", holder: "Library", rights: "Public domain", rightsUrl: "https://example.org/r", n: 5, name_of: "Cichla temensis", sheets: rows.slice(0, 2) }]);
  assert.match(html, /2 of 5 drawings by <a href="\/illustrators\?who=x&amp;q=Cichla%20temensis">Someone/);
  assert.equal(drewHtml(undefined), "");
});
test("every fish with a drawing is found by its name, its artist and its group, once for each artist", () => {
  const card = (id: string, fishes: Card["fishes"]): Card => ({ id, name: `Name ${id}`, short: id, years: "", nation: [], decades: [], first: 1, did: "", where: "", span: ["", ""], face: ["", 1, 1], drawings: 1, species: 1, groups: [], fishes });
  const people = [card("b", [["Cichla temensis", "X1", "Cichlids", 2, "s1", 4, 3, "Cichlidae"], ["Arapaima gigas", "X2", "Bonytongues", 1, "s2", 4, 3, "Cichlidae"]]), card("a", [["Cichla temensis", "X1", "Cichlids", 1, "s9", 4, 3, "Cichlidae"]])];
  const names = (kinds: string[] | null, text = "") => fishesDrawn(people, kinds, text).map((r) => `${r.who.id} ${r.f[0]}`);
  assert.deepEqual(names(null), ["b Arapaima gigas", "a Cichla temensis", "b Cichla temensis"]);
  assert.deepEqual([names(["Cichlids"], "name b"), names(null, "gigas"), names(["Catfishes"])], [["b Cichla temensis"], ["b Arapaima gigas"], []]);
  assert.match(fishThumb(fishesDrawn(people, null, "gigas")[0]), /who=b&amp;q=Arapaima%20gigas.*src="\/drawings\/b\/s2\.jpg".*1 drawing by b/);
});
test("drawings by family and genus: of today's names, a sheet once for each, genera of the family chosen", () => {
  const items = [[{ s: "Cichla temensis", f: "Cichlidae" }, { s: "Cichla monoculus", f: "Cichlidae" }], [{ lib: "Loricariidae", f: "Loricariidae" }], [{ s: "Heros efasciatus", lib: "Acara", f: "Cichlidae" }], [{ lib: "Loricaria", f: "Loricariidae" }]];
  assert.deepEqual(kinds(items, {}).family, [["Cichlidae", 2], ["Loricariidae", 2]]);
  assert.deepEqual(kinds(items, { family: "Cichlidae" }).genus, [["Cichla", 1], ["Heros", 1]]);
  assert.deepEqual(kinds(items, { family: "Loricariidae" }).genus, [["Loricaria", 1]]);
  assert.deepEqual([isKind(items[2][0], { genus: "Heros" }), isKind(items[2][0], { family: "Loricariidae" }), isKind(items[1][0], {})], [true, false, true]);
});
test("the plates of books: what stands on them, and no name of today that is only a guess", () => {
  const html = figure(one({ by: "Drawn by F. Day", no: "Plate CXXI", fish: [{ s: "Aplocheilus panchax", lib: "Haplochilus panchax" }, { lib: "Haplochilus rubrostigma" }] }), { ...holder, keeper: "book", from: "a book" });
  for (const s of ["Drawn by F. Day", "In the book as <em>Haplochilus panchax", "Haplochilus rubrostigma</em>, a name we cannot put into today’s", "Plate from a book:"]) assert.ok(html.includes(s), s);
});
test("a sheet says what a reader should know of its fish: a name by synonymy only, and the sea", () => {
  assert.deepEqual([["Esox lucius", "Lucius lucius"], ["Morone saxatilis", "Roccus lineatus"], ["Alestes baremoze", "Alestes baremose"], ["Heros efasciatus", "Heros"]].map(([s, lib]) => joined({ s, lib })), [false, true, false, false]);
  const html = figure(one({ fish: [{ s: "Morone saxatilis", lib: "Roccus lineatus", c: "striped bass", w: "d" }], cat: "https://www.biodiversitylibrary.org/page/1" }), { ...holder, keeper: "report" });
  for (const s of ["(striped bass)", "by synonymy only", "Travels between river and sea", "The page in the report", "On Wikimedia Commons"]) assert.ok(html.includes(s), s);
  assert.equal(waters(one({ fish: [{ s: "Aa bb", w: "s" }, { s: "Cc dd" }] })), "<em>Aa bb</em>: listed as a fish of the sea");
  assert.ok(!figure(one({}), holder).includes("synonymy"));
});
test("the viewer gets the full sheet with who drew it, who keeps it and its rights", () => {
  const [p] = sheets([one({ full: "https://example.org/full.jpg", as: "<b>" })], holder);
  assert.ok(p.show && largeUrl(p) === "https://example.org/full.jpg" && !p.sheet!.caption.includes("<b>"));
  for (const s of ["Drawn by Someone", "Library, ARC_1", "Public domain"]) assert.ok(viewerCaptionHtml(p, "").includes(s), s);
  assert.equal(sheets([one({ full: "https://upload.wikimedia.org/wikipedia/commons/8/8c/A_%281%29.jpg" })], holder)[0].sheet!.again, "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8c/A_%281%29.jpg/1280px-A_%281%29.jpg");
  assert.equal(largeUrl(sheets([one({})], holder)[0]), "/a.jpg");
});
test("the published drawings: each sheet once, with a picture, a source and the journey's own stops", () => {
  const read = (f: string) => JSON.parse(readFileSync(new URL(`../src/frontend/data/${f}.json`, import.meta.url), "utf8"));
  const all: Illustrator[] = read("illustrators").people.map((p: any) => read(`illustrator-${p.id}`)), stops = new Set(read("expedition-thayer").stops.map((s: any) => s.n));
  for (const p of all) assert.ok(p.where && p.drawings.some((d) => d.id === p.face) && readFileSync(new URL(`../src/frontend/drawings/${p.id}/face.jpg`, import.meta.url)).length > 20000, p.id);
  for (const p of all) assert.equal(new Set(p.drawings.map((d) => d.id)).size, p.drawings.length);
  for (const c of read("illustrators").people as Card[]) for (const f of c.fishes) assert.ok(all.find((p) => p.id === c.id)!.drawings.some((d) => d.id === f[4]), f[0]);
  for (const p of all) for (const d of p.drawings) {
    assert.ok(d.fish.length && d.fish.every((f) => (f.s || f.lib) && (f.f || f.lib === "Pleurops")), d.no);
    assert.match(d.full || "", /^https:\/\/(thumb|upload)\.wikimedia\.org\/wikipedia\/commons\//);
    assert.ok(!d.cat || d.cat.startsWith("https://"), d.no);
    assert.match(d.url, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    assert.ok(p.id !== "burkhardt" || !d.date || /^186[56]/.test(d.date), d.no);
    assert.ok((d.stops || []).every((n) => stops.has(n)), d.no);
    assert.ok(readFileSync(new URL(`../src/frontend${d.img}`, import.meta.url)).length > 1000, d.img);
  }
});
