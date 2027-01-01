import test from "node:test";
import assert from "node:assert/strict";
import { MOST } from "../src/frontend/sidebyside.ts";
import { COMPARE_MOST, drawnBasins, isStray, keyHtml, linksHtml, shortName, speciesOf, togglePick, treeHtml, treeOf, type Pick, type TreeState } from "../src/frontend/taxotree.ts";
import { askedOf } from "../src/frontend/tree.ts";

const esc = (s: any) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const sp = (key: string, name: string, n = 5, map = "default") => ({ key, name, n, map });
const pick = (key: string, name: string, map = "default"): Pick => ({ id: `s:${key}`, kind: "species", name, refs: [sp(key, name, 5, map)] });
const st = (more: Partial<TreeState> = {}): TreeState => ({ families: new Set(), genera: new Set(), every: new Set(), picks: [], current: "", home: "", ...more });

test("a color stays with its species when another one is taken away, and four is the most", () => {
  let p: (Pick | null)[] = [];
  for (const k of ["A", "B", "C", "D"]) p = togglePick(p, pick(k, `Epiplatys ${k}`))!;
  assert.equal(togglePick(p, pick("E", "Epiplatys e")), null);
  p = togglePick(p, pick("B", "x"))!;
  assert.deepEqual(p.map((x) => x?.id || ""), ["s:A", "", "s:C", "s:D"]);
  assert.deepEqual(togglePick(p, pick("E", "Epiplatys e"))!.map((x) => x?.id), ["s:A", "s:E", "s:C", "s:D"]);
});

test("a species report: order, family, the open genus with its species, the species marked, the other genera folded", () => {
  const rows = speciesOf({ s: [["K2", "Epiplatys fasciolatus", "", 9, "LC", "default", 0], ["K1", "Epiplatys dageti", "Redchin panchax", 75, "LC", "default", 0], ["K3", "Epiplatys nullus", "", 0, "", "default", 0]], x: [["K4", "Epiplatys zenkeri", 0]] });
  const others = Array.from({ length: 20 }, (_, i) => ({ name: `Genus${i}`, on: 2, off: 0 }));
  const html = treeHtml([{ name: "Nothobranchiidae", order: "Cyprinodontiformes", genera: [{ name: "Epiplatys", on: 3, off: 1, rows }, ...others] }], st({ genera: new Set(["Epiplatys"]), current: "K1" }), [pick("K1", "Epiplatys dageti")], esc);
  assert.match(html, /Cyprinodontiformes.*Nothobranchiidae/s);
  assert.match(html, /is-here" aria-current="true"><button[^>]*data-sp="K1" aria-pressed="true"/);
  assert.match(html, /E\. dageti/);
  assert.doesNotMatch(html, /data-sp="K3"|data-sp="K4"|Genus7/);
  assert.match(html, /not on our maps/);
  assert.match(html, /Show the other 20 genera of Nothobranchiidae/);
});

test("a country's fishes by order, family and genus, closed at first", () => {
  const row = (key: string, name: string, family: string) => ({ key, name, common: "", family, count: 3, map: "default" });
  const tree = treeOf([row("1", "Epiplatys dageti", "Nothobranchiidae"), row("2", "Tilapia busumana", "Cichlidae"), row("3", "Epiplatys bifasciatus", "Nothobranchiidae"), row("4", "Oddus fishus", "")], { Nothobranchiidae: "Cyprinodontiformes", Cichlidae: "Cichliformes" });
  assert.deepEqual(tree.map((f) => [f.order, f.name, f.genera.length]), [["Cichliformes", "Cichlidae", 1], ["Cyprinodontiformes", "Nothobranchiidae", 1], ["", "Family not known", 1]]);
  const html = treeHtml(tree, st({ where: "in Ghana" }), [], esc);
  assert.doesNotMatch(html, /Epiplatys/);
  assert.match(html, /Cichliformes <span class="tx-n tx-kind">cichlids and leaffishes</);
  assert.match(html, /Cichlidae <span class="tx-n tx-kind">cichlid</);
  assert.match(treeHtml(tree, st({ families: new Set(["Cichlidae"]) }), [], esc), /<em>Tilapia<\/em> <span class="tx-n tx-kind">[^<]*cichlid</);
  assert.match(html, /Order not known/);
  assert.match(treeHtml(tree, st({ families: new Set(["Nothobranchiidae"]) }), [], esc), /data-genus="Epiplatys" aria-expanded="false"/);
});

test("what the map says: shared basins once, the rest of the genus apart", () => {
  const a = pick("A", "Epiplatys a"), b = pick("B", "Epiplatys b"), where: Record<string, string[]> = { A: ["1", "2"], B: ["2", "3"], C: ["3", "4"] };
  const drawn = drawnBasins([a, null, b], [sp("C", "Epiplatys c")], (s) => where[s.key]);
  assert.deepEqual([...drawn].sort().map(([id, d]) => [id, d.at.join(), d.base]), [["1", "0", false], ["2", "0,2", false], ["3", "2", true], ["4", "", true]]);
  const key = keyHtml([a, null, b], drawn, "Epiplatys", () => 5, esc);
  assert.match(key, /More than one of them <span class="tx-n">1 basin</);
  assert.match(key, /Only others of <em>Epiplatys<\/em> <span class="tx-n">1 basin</);
  assert.match(key, />C<\/span><span><em>Epiplatys b/);
  const lake = keyHtml([a, b], drawnBasins([a, b], [sp("C", "Epiplatys c")], (s) => ({ A: ["bl-0001 1", "bl-0001 2"], B: ["bl-0001 2", "9"], C: ["bl-0001 3"] } as any)[s.key]), "Epiplatys", () => 5, esc, undefined, () => "Lake Test");
  assert.match(lake, /5 records in Lake Test</);
  assert.match(lake, /5 records in Lake Test and 1 river basin</);
  assert.match(lake, /More than one of them <span class="tx-n">1 stretch of shore</);
});

test("links: one map for the big map, two or three species for the comparison", () => {
  const two = linksHtml([pick("A", "Epiplatys a"), pick("B", "Epiplatys b")], "", esc);
  assert.match(two, /dataset=default&amp;taxon=species%3AEpiplatys%20a,species%3AEpiplatys%20b/);
  assert.match(two, /\/compare\?species=A,B/);
  assert.doesNotMatch(linksHtml([pick("A", "A a"), pick("B", "B b", "cichlidae")], "", esc), /big map/);
  assert.equal(linksHtml([], "", esc), "");
  // 2026-12-31: Compare selected is always there, and says why when it cannot work
  assert.match(two, />Compare selected \(2\)</);
  assert.match(linksHtml([pick("A", "A a")], "", esc), /<button[^>]* disabled [^>]*>Compare selected<\/button>.*Choose one or two more species/);
  const four = linksHtml(["A", "B", "C", "D"].map((k) => pick(k, `Epiplatys ${k.toLowerCase()}`)), "", esc);
  assert.match(four, /disabled .*takes 3 species/);
  assert.match(four, /big map/);
  assert.equal(COMPARE_MOST, MOST);
});

test("the address of /tree takes names, countries and maps, nothing else", () => {
  assert.deepEqual(askedOf("?species=fundulopanchax%20walkeri&embed=1"), { genus: "", species: "Fundulopanchax walkeri", country: "", collector: "", map: "default", embed: true });
  assert.deepEqual(askedOf("?genus=<b>&country=Ghana&map=../x"), { genus: "", species: "", country: "", collector: "", map: "default", embed: false });
  assert.equal(askedOf("?country=gh").country, "GH");
  assert.equal(shortName("Epiplatys sexfasciatus"), "E. sexfasciatus");
});

test("a jar in Berlin does not send the map to Europe", () => {
  assert.equal(isStray(["2060379690", 0, 1, 0], "2"), true);
  assert.equal(isStray(["1060379690", 0, 1, 0], "2"), false);
  assert.equal(isStray(["2060379690", 0, 9, 3], "2"), false); // stated as introduced
  assert.equal(isStray(["2060379690", 0, 9, 0], "2!"), false);
});
