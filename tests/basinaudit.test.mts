import { test } from "node:test";
import assert from "node:assert/strict";
import { DWC_COLUMNS, auditBasin, auditCsv, auditDwc, saysNotHere } from "../src/frontend/basinaudit.ts";
import { PAGE, findMentions, namesIndex, pageText, resolveMentions } from "../src/frontend/checklist.ts";

const names = namesIndex({ schema: "basinmap-species-names/1", names: { "hyphessobrycon innesi": ["N"], "paracheirodon innesi": ["N"], "paracheirodon axelrodi": ["C"], "symphysodon discus": ["D"], "ancistrus nudus": ["Z"] } })!;
const maps = { maps: [{ id: "a", title: "A" }], species: { N: ["Paracheirodon innesi", [[0, 68, 9]]], C: ["Paracheirodon axelrodi", [[0, 500, 20]]], D: ["Symphysodon discus", [[0, 40, 5]], { iucn: "VU" }], Z: ["Ancistrus nudus", [[0, 3, 1]]] } };
const lives = (key: string, name: string, more = {}): any => ({ key, name, common: "", family: "F", group: "x", iucn: "LC", count: 5, first: 1900, last: 2020, standing: "wild", why: "", checked: "", map: "a", joined: [], note: "", ...more });
const text = `${PAGE}Fishes of the river. Hyphessobrycon innesi was common.\n${PAGE}Paracheirodon innesi, P. axelrodi and Symphysodon discus came from the market. Ancistrus cf. nudus.`;
const found = resolveMentions(findMentions(text, names), names, maps, ["a"]);

test("each name keeps its page and the words around it", () => {
  const f = new Map(found.map((x) => [x.name, x]));
  assert.deepEqual(f.get("hyphessobrycon innesi")!.contexts, [{ page: 1, text: "Fishes of the river. Hyphessobrycon innesi was common.", hit: "Hyphessobrycon innesi" }]);
  assert.equal(f.get("paracheirodon axelrodi")!.contexts[0].page, 2);
  assert.match(f.get("paracheirodon axelrodi")!.contexts[0].text, /^Paracheirodon innesi, P\. axelrodi and/);
  assert.equal(findMentions("Paracheirodon innesi", names)[0].contexts[0].page, 0, "pasted text has no pages");
});

test("a name broken over two lines of a PDF is read, two list entries stay apart", () => {
  const t = pageText([{ str: "with Paracheirodon", hasEOL: true }, { str: "innesi in" }, { str: " streams.", hasEOL: true }, { str: "Ancistrus nudus", hasEOL: true }, { str: "Symphysodon discus" }]);
  assert.equal(t, "with Paracheirodon innesi in streams.\nAncistrus nudus\nSymphysodon discus");
});

const a = auditBasin(found, [lives("N", "Paracheirodon innesi", { last: 1970 }), lives("D", "Symphysodon discus", { iucn: "VU", standing: "introduced" }), lives("X", "Tatia nigra", { count: 9 }), lives("Y", "Sea fish", { standing: "sea" }), lives("W", "Other family", { family: "G" })], 2026);

test("the text beside the basin", () => {
  assert.deepEqual(a.rows.map((r) => [r.accepted, r.written, r.findings]), [
    ["Paracheirodon innesi", "Hyphessobrycon innesi; Paracheirodon innesi", ["old-name", "quiet"]],
    ["Paracheirodon axelrodi", "P. axelrodi", ["no-record"]],
    ["Symphysodon discus", "Symphysodon discus", ["threatened", "introduced"]],
    ["Ancistrus nudus", "Ancistrus cf. nudus", ["no-record"]]]);
  assert.equal(a.rows[1].elsewhere, 500);
  assert.deepEqual(a.missing.map((s) => s.name), ["Tatia nigra"], "same families only, no fish of the sea");
});

test("the files: the whole comparison, and only what was ticked as Darwin Core", () => {
  const o = { basin: "Rio Negro near Barcelos", hybas: "6060000010", level: "06", cite: "=Ann 1999, Fishes", file: "", dois: ["10.15468/dl.x"], made: "2026-12-24" };
  const all = auditCsv(a, o);
  assert.match(all, /not a statement that the species lives in this basin/);
  assert.match(all, /recorded here, not found in the text/);
  const dwc = auditDwc([a.rows[1]], o).trim().split("\r\n");
  assert.equal(dwc.length, 2);
  assert.equal(dwc[0], DWC_COLUMNS.join(","));
  assert.match(dwc[1], /^basinmap-literature:6060000010:ann-1999-fishes:C,MaterialCitation,present,Paracheirodon axelrodi,https:\/\/www\.catalogueoflife\.org\/data\/taxon\/C,species,P\. axelrodi,/);
  assert.match(dwc[1], /"'=Ann 1999, Fishes"/, "no formula for a spreadsheet");
  assert.match(dwc[1], /p\. 2: /);
});

test("a species that the sentence calls absent is marked, its neighbours are not", () => {
  const t = "Paracheirodon axelrodi was abundant. Hyphessobrycon innesi was absent. Symphysodon discus occurred with P. axelrodi.";
  assert.ok(saysNotHere(t, "Hyphessobrycon innesi"));
  assert.ok(!saysNotHere(t, "Paracheirodon axelrodi"));
  assert.ok(!saysNotHere(t, "Symphysodon discus"));
  assert.ok(saysNotHere("We did not collect others; P. axelrodi was not found.", "P. axelrodi"));
  const b = auditBasin(resolveMentions(findMentions(t, names), names, maps, ["a"]), [], 2026);
  assert.deepEqual(b.rows.filter((r) => r.findings.includes("not-here")).map((r) => r.accepted), ["Paracheirodon innesi"]);
});

test("a fish that no map has is not said to lack records here", () => {
  const f = { written: "Solea solea", name: "solea solea", qualifier: "", count: 1, contexts: [], status: "unmapped", keys: ["S"], accepted: ["Solea solea"], suggestion: "", maps: [], flags: {}, other: { name: "Solea solea", family: "Soleidae", provisional: false, extinct: false, sea: true } } as any;
  assert.deepEqual(auditBasin([f], [], 2026).rows.map((r) => r.findings), [["no-map"]]);
});
