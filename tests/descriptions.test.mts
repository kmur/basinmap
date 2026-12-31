import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { aboutHtml, chainOf, fileOf, pictureHtml, plain, shownFor, words, type Entry } from "../src/frontend/descriptions.ts";
import { treeHtml } from "../src/frontend/taxotree.ts";

const data = (name: string) => JSON.parse(readFileSync(new URL(`../src/frontend/data/${name}`, import.meta.url), "utf8"));
const doc = data("descriptions.json"), genera = data("genera.json").genera, orders = data("family-orders.json").families;
const entry = (more: Partial<Entry> = {}): Entry => ({ rank: "genus", name: "Epiplatys", text: "Fishes of *Epiplatys* & streams.", status: "draft", written: "2026-12-27", sources: [{ t: "FishBase: Epiplatys dageti", u: "https://www.fishbase.org/summary/1" }], ...more });
// known only as fossils, or nearly so: no text on purpose
const FOSSIL = new Set("Peipiaosteidae Utschamiellidae Caturidae Ionoscopidae Sinamiidae Lepidotidae Deccanoidae Monginaiidae Pseudocardiniidae Sancticarolitidae Silesunionidae Tamesnellidae Tegulaedontidae Unionellidae".split(" "));

test("a species without a text has that of its genus, then of its family, and the page says so", () => {
  assert.deepEqual(chainOf("species", "Epiplatys dageti", "Nothobranchiidae"), ["species:Epiplatys dageti", "genus:Epiplatys", "family:Nothobranchiidae"]);
  assert.deepEqual(chainOf("order", "Cichliformes"), ["order:Cichliformes"]);
  assert.equal(fileOf("genus:Epiplatys"), "/descriptions/ep.json");
  assert.match(aboutHtml({ entry: entry(), of: "genus" }, { asked: "Epiplatys dageti" }), /About the genus <em>Epiplatys<\/em>/);
  assert.doesNotMatch(aboutHtml({ entry: entry(), of: "genus" }, { asked: "Epiplatys" }), /About the/);
});
test("italics, sources, and who has read it", () => {
  assert.equal(words("*Aus* <b> & c"), "<em>Aus</em> &#60;b&#62; &#38; c");
  assert.equal(plain("*Aus* bus"), "Aus bus");
  const html = aboutHtml({ entry: entry(), of: "genus" }, { asked: "Epiplatys" });
  assert.match(html, /not yet reviewed.*No ichthyologist.*fishbase\.org\/summary\/1/s);
  assert.match(aboutHtml({ entry: entry({ status: "reviewed", reviewer: "A. Person, ichthyologist", reviewed: "2027-01-02" }), of: "genus" }, { asked: "Epiplatys" }), /Reviewed by A\. Person/);
});
test("in the tree an order and the only family can be asked about", () => {
  const html = treeHtml([{ name: "Nothobranchiidae", order: "Cyprinodontiformes", genera: [] }], { families: new Set(), genera: new Set(), every: new Set(), picks: [], current: "", home: "" }, [], (s) => String(s));
  assert.match(html, /data-order-about="Cyprinodontiformes".*data-family-about="Nothobranchiidae"/s);
});
test("the published texts: right length, with sources, a known status, and each on a taxon the tree has", () => {
  const limits: Record<string, [number, number]> = { order: [60, 100], family: [40, 80], subfamily: [25, 50], genus: [25, 50], species: [15, 40] };
  const known = new Set([...Object.keys(orders), ...Object.values(genera).flatMap((g: any) => g.f || [])]);
  const settled = new Set(Object.values(genera).flatMap((g: any) => (g.s || []).map((s: any) => s[1])));
  assert.equal(new Set(doc.entries.map((e: any) => `${e.rank}:${e.name}`)).size, doc.entries.length);
  for (const e of doc.entries) {
    const n = e.text.split(/\s+/).length, [low, high] = limits[e.rank];
    assert.ok(n >= low && n <= high, `${e.id}: ${n} words`);
    assert.ok(e.sources.length && e.sources.every((s: string) => /^https:\/\//.test(doc.sources[s]?.u)), e.id);
    assert.ok(e.status === "draft" || (e.status === "reviewed" && e.reviewer && e.reviewed), e.id);
    assert.equal((e.text.match(/\*/g) || []).length % 2, 0, e.id);
    if (e.rank === "genus") assert.ok(genera[e.name], e.id);
    if (e.rank === "species") assert.ok(settled.has(e.name), e.id);
    if (e.rank === "family") assert.ok(known.has(e.name), e.id);
  }
});
test("every order and family with fishes on our maps has a text, apart from fossils", () => {
  const has = new Set(doc.entries.map((e: any) => `${e.rank}:${e.name}`)), missing = new Set<string>();
  for (const g of Object.values(genera) as any[]) {
    const f = g.f?.[0];
    if (!f || !g.s?.some((s: any) => s[3])) continue;
    if (!has.has(`family:${f}`) && !FOSSIL.has(f)) missing.add(f);
    if (orders[f] && !has.has(`order:${orders[f]}`) && !FOSSIL.has(f)) missing.add(orders[f]);
  }
  assert.deepEqual([...missing], []);
});
test("everyday names inside a sentence", async () => {
  const { lowerCommon } = await import("../src/frontend/descriptions.ts");
  assert.deepEqual(["South Pacific flounders", "Bowfins", "Gouramies and fighting fishes"].map(lowerCommon), ["South Pacific flounders", "bowfins", "gouramies and fighting fishes"]);
});
test("a genus or species never shows a fish of another genus (owner: a Nothobranchius stood for Epiplatys)", () => {
  const family = { entry: entry({ rank: "family", name: "Nothobranchiidae", photo: ["AAAA", "Nothobranchius furzeri"] }), of: "family" as const };
  assert.deepEqual(shownFor("genus", "Epiplatys", "", family, { photo: ["BBBB", "Epiplatys sexfasciatus"] }), { photo: ["BBBB", "Epiplatys sexfasciatus"] });
  assert.deepEqual(shownFor("genus", "Epiplatys", "", family, null), {});
  assert.deepEqual(shownFor("species", "Epiplatys dageti", "", family, null), {});
  assert.deepEqual(shownFor("species", "Epiplatys dageti", "CCCC", family, null), { photo: ["CCCC", "Epiplatys dageti"] });
  assert.equal(shownFor("family", "Nothobranchiidae", "", family, null).photo![1], "Nothobranchius furzeri");
  for (const e of doc.entries) if (e.rank === "genus") for (const n of [e.photo?.[1], e.picture?.species]) if (n) assert.equal(n.split(" ")[0], e.name, e.id);
});
test("a picture kept on the site has its file, its author and a free licence, and shows them", () => {
  const kept = doc.entries.filter((e: any) => e.picture).map((e: any) => e.picture);
  for (const p of kept) {
    assert.ok(statSync(new URL(`../src/frontend/taxon-pictures/${p.src}`, import.meta.url)).size > 2000, p.src);
    assert.ok(p.by && /^(CC0|CC BY|Public domain|GFDL)/.test(p.licence) && !/NC|ND/.test(p.licence) && /^https:\/\//.test(p.licenceUrl) && /^https:\/\/commons\.wikimedia\.org\//.test(p.page), p.src);
  }
  const html = pictureHtml({ src: "a.jpg", species: "Fundulopanchax gardneri", by: "A <b>", licence: "CC BY-SA 4.0", licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/", page: "https://commons.wikimedia.org/wiki/File:A.jpg" });
  assert.match(html, /<em>Fundulopanchax gardneri<\/em>\. Photo: A &#60;b&#62;, <a href="https:\/\/creativecommons[^>]*>CC BY-SA 4\.0<\/a>/);
});
test("every living killifish genus with records has a text of its own", () => {
  const has = new Set(doc.entries.filter((e: any) => e.rank === "genus").map((e: any) => e.name));
  const small = new Set("Foerschichthys".split(" ")); // no source at hand
  const families = new Set("Nothobranchiidae Aplocheilidae Rivulidae Aphaniidae Cyprinodontidae Valenciidae Fundulidae Profundulidae".split(" "));
  const missing = Object.entries(genera).filter(([n, g]: any) => families.has(g.f?.[0]) && !has.has(n) && !small.has(n) && g.s?.filter((s: any) => !s[6]).reduce((a: number, s: any) => a + (s[3] || 0), 0) > 5).map(([n]) => n);
  assert.deepEqual(missing, []);
});
