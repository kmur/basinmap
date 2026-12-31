import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { WHYS, coverageHtml, coverageOf, eponymsLine, goneByReason, namesGiven, pickEponyms } from "../src/frontend/peoplefacts.ts";
import { NAME_TERMS, ALL_TERMS, TERMS } from "../src/frontend/glossary.ts";
import { givenBy, type Author } from "../src/frontend/ichthyologists.ts";

const read = (n: string) => JSON.parse(readFileSync(new URL(`../src/frontend/data/${n}.json`, import.meta.url), "utf-8"));
const esc = (s: any) => String(s);

test("another spelling is no species, and every name stands under one reason", () => {
  const gone = [{ why: "spelling" as const }, { why: "own" as const }, { why: "used" as const }, {}];
  assert.equal(namesGiven(gone), 2);
  assert.deepEqual(goneByReason(gone).map((x) => [x.why, x.rows.length]), [["older", 1], ["own", 1], ["used", 1], ["spelling", 1]]);
});

test("the published reasons are known ones, and Boulenger's spellings are told apart", () => {
  for (const c of read("ichthyologists").people) {
    const gone: Author["gone"] = read(`ichthyologist-${c.id}`).gone;
    assert.ok(gone.every((g) => WHYS.some(([w]) => w === g.why)), c.id);
    assert.equal(goneByReason(gone).reduce((n, x) => n + x.rows.length, 0), gone.length, c.id);
  }
  const b: Author = read("ichthyologist-boulenger"), of = (s: string) => b.gone.find((g) => g.s === s)?.why;
  assert.deepEqual([of("Alestes jacksoni"), of("Acestra gladius"), of("Alestes natalensis"), of("Hydrocyon vittatus")], ["spelling", "older", "own", "used"]);
});

test("every record is counted once under where and once under when, on every collector's page", () => {
  for (const p of read("collectors").people) {
    const c = coverageOf(p.records);
    assert.equal(c.point + c.placed + c.words + c.nowhere + c.withheld + c.aquarium, p.records.length, p.id);
    assert.equal(c.year + c.entered + c.undated, p.records.length, p.id);
    assert.ok(c.both <= Math.min(c.year, c.point + c.placed));
  }
  const html = coverageHtml(coverageOf([{ s: "Aa bella", c: "", m: "", xy: [1, 2], v: 1, e: 1904 }, { s: "Aa bella", c: "", m: "", x: 1 }]), "Bates", esc);
  assert.match(html, /count all 2 records/);
  assert.match(html, /village the label names/);
  assert.match(html, /None has both/);
  assert.doesNotMatch(html, /with coordinates from the museum/);
});

test("fishes named after somebody: up to twelve, each kind first, no genus and no name out of use", () => {
  const kinds: Record<string, string> = { A: "killifish", B: "cichlid", C: "cichlid", D: "catfish", E: "carp" };
  const kind = (s: string) => kinds[s[0]] || "";
  const after = [{ s: "A x", note: "", rank: "species" as const }, { s: "B x", note: "", rank: "species" as const }, { s: "C x", note: "", rank: "species" as const }, { s: "D x", note: "", rank: "species" as const }, { s: "E x", note: "", rank: "species" as const }, { s: "Zus y", note: "", rank: "genus" as const }, { s: "Old z", note: "", rank: "species" as const, now: "A x" }, { s: "Zor y", note: "", rank: "species" as const, for: "somebody else" }];
  assert.deepEqual(pickEponyms(after, kind).map((x) => x.s), ["A x", "B x", "C x", "D x", "E x"]);
  const many = [...Array.from({ length: 14 }, (_, i) => ({ s: `B ${i}`, note: "", rank: "species" as const })), after[0]];
  assert.deepEqual([pickEponyms(many, kind).length, pickEponyms(many, kind).some((x) => x.s === "A x")], [12, true]);
  assert.match(eponymsLine(after, "Bates", kind, (s) => s, esc), /Named after Bates:.*all 8/);
  assert.equal(eponymsLine([after[5]], "Bates", kind, (s) => s, esc), "");
});

test("a sender known only as giver is told apart from a collector", () => {
  const rows: any[] = [{ s: "A", t: [{ w: "X", d: 1 }, { w: "Y" }] }, { s: "B", t: [{ w: "X" }, { w: "X", d: 1 }] }];
  assert.deepEqual([givenBy(rows, "X"), givenBy(rows, "Y")], [1, 0]);
});

test("the words of museums are explained on the pages of people, not in the general list", () => {
  assert.ok(["holotype", "syntype", "lectotype", "paralectotype", "author", "determiner", "eponym", "synonym", "accession"].every((t) => NAME_TERMS.includes(t) && !ALL_TERMS.includes(t) && TERMS[t]));
});

test("the four fishes the owner named stand near the top of Bates's page", () => {
  const bates = read("collectors").people.find((p: any) => p.id === "bates"), line = eponymsLine(bates.after, "Bates", () => "", (s) => s, esc);
  for (const s of ["Aphyosemion batesii", "Benitochromis batesii", "Microsynodontis batesii", "Paramormyrops batesii"]) assert.ok(line.includes(s), s);
});
