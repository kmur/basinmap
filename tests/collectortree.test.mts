import test from "node:test";
import assert from "node:assert/strict";
import { dotsOf, isOf, treeOfRecords, type Kin } from "../src/frontend/collectortree.ts";
import { drawnBasins, treeHtml, type Pick } from "../src/frontend/taxotree.ts";
import { askedOf } from "../src/frontend/tree.ts";

const esc = (s: any) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
const kin: Kin = { orders: { Nothobranchiidae: "Cyprinodontiformes" }, genera: { Epiplatys: "Nothobranchiidae" }, species: { K1: ["Redchin panchax", "default"] } };
const records: any[] = [
  { s: "Epiplatys dageti", k: "K1", c: "GH", m: "X", y: 1970, xy: [1, 2], p: "Pool", g: 1 }, { s: "Epiplatys dageti", k: "K1", c: "GH", m: "X", y: 1965, xy: [1, 2], g: 2 },
  { s: "Epiplatys dageti", k: "K1", c: "GH", m: "X" }, { s: "Epiplatys dageti", k: "K1", c: "GH", m: "X", x: 1 }, { s: "Epiplatys dageti", k: "K1", c: "", m: "X", xy: [9, 9], a: 1 },
  { s: "Epiplatys", c: "GH", m: "X", xy: [3, 4], v: 1 }, { s: "Epiplatys oldname", c: "GH", m: "X" }, { s: "", c: "GH", m: "X", xy: [1, 2] }];

test("a collector's tree has only their fishes; a genus alone is no species, and a name on no map has no report", () => {
  const tree = treeOfRecords(records, kin);
  assert.deepEqual(tree.map((f) => [f.order, f.name, f.genera[0].on, f.genera[0].rows!.map((s) => [s.key, s.n])]), [["Cyprinodontiformes", "Nothobranchiidae", 2, [["K1", 5], ["Epiplatys oldname", 1], ["Epiplatys", 1]]]]);
  const html = treeHtml(tree, { families: new Set(), genera: new Set(["Epiplatys"]), every: new Set(), picks: [], current: "", home: "", orders: true }, [], esc);
  assert.match(html, /Species not known/);
  assert.equal(html.match(/class="tx-go"/g)!.length, 1);
  assert.match(html, /data-order-pick="Cyprinodontiformes".*data-family-pick="Nothobranchiidae".*data-genus-pick="Epiplatys"/s);
});

test("the dots are the places of the records; what is not on the map is counted with its reason", () => {
  const d = dotsOf({ records });
  assert.deepEqual(d.spots.map((s) => [s.lon, s.lat, s.records.length]), [[1, 2, 3], [3, 4, 1]]);
  assert.deepEqual(d.rows("K1"), [["0", 1965, 2]]);
  assert.match(d.note(["K1"]), /On the map: 2 of the 5 records of what is chosen\. Not on it: 1 without coordinates, 1 whose place we leave out here, because the species is threatened or traded, 1 of aquarium fish\./);
  assert.match(d.note(["Epiplatys"]), /village/);
  assert.match(d.note(["Epiplatys oldname"]), /None of the 1 record of/);
  assert.match(d.tell(0, ["K1"], esc), /Pool.*dageti<\/em>: 2 records.*1965, 1970/s);
  assert.doesNotMatch(d.tell(0, ["K1"], esc), /Not identified/);
  assert.equal(records.filter(isOf(["Epiplatys"])).length, 1);
});

test("a species is drawn over its own family; two groups apart in one basin are both there", () => {
  const sp = (key: string) => ({ key, name: `Aus ${key}`, n: 1, map: "default" }), pick = (id: string, keys: string[]): Pick => ({ id, kind: "family", name: id, refs: keys.map(sp) });
  const d = drawnBasins([pick("f", ["a", "b"]), pick("s", ["a"]), pick("o", ["c"])], [], (s) => ({ a: ["1"], b: ["2"], c: ["1"] } as any)[s.key]);
  assert.deepEqual([d.get("1"), d.get("2")], [{ at: [0, 1, 2], top: [1, 2], base: false }, { at: [0], top: [0], base: false }]);
});

test("a collector's id in the address of /tree", () => {
  assert.equal(askedOf("?collector=Bates&embed=1").collector, "bates");
  assert.equal(askedOf("?collector=../x").collector, "");
});
