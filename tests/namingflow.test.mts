import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { speciesBy } from "../src/frontend/ichthyologists.ts";
import { namesGiven } from "../src/frontend/peoplefacts.ts";
import { evidenceHtml, flowHtml, flowRows, nearest, ROWS } from "../src/frontend/namingflow.ts";

const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const read = (f: string) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), "utf8"));
const p = read("src/frontend/data/ichthyologist-boulenger.json"), extra = read("src/frontend/data/people-pictures.json").people["ichthyologists:boulenger"];
const fish = (s: string) => s, country = (c: string) => c;

test("the rows count what the panels of the page count", () => {
  for (const by of ["w", "c"] as const) assert.deepEqual(flowRows(p, by).map((r) => [r.key, r.n]), speciesBy(p.species, by));
  for (const r of flowRows(p, "w")) assert.equal([...r.years.values()].reduce((n, x) => n + x.length, 0), r.n);
});

test("each species has one outcome, and a respelled or moved name is no second species", () => {
  const rows = Object.fromEntries(flowRows(p, "fate").map((r) => [r.key, r.n]));
  assert.equal(rows.stayed + rows.moved, p.species.length);
  assert.equal(rows.another, namesGiven(p.gone));
  const one = { species: [{ s: "Brycinus jacksonii", a: "(B, 1912)", y: 1912, o: "" }], gone: [{ s: "Alestes jacksoni", y: 1912, now: "Brycinus jacksonii", why: "spelling" as const }, { s: "Alestes curtus", y: 1920, now: "Brycinus jacksonii", why: "older" as const }], short: "B" };
  assert.deepEqual(flowRows(one, "fate").map((r) => [r.key, r.n]), [["moved", 1], ["another", 1]]);
});

test("every circle leads to its evidence, but not for a threatened fish", () => {
  const t = (x: object) => ({ t: "Holotype", c: "CD", w: "A", p: "Secret pool", g: 77, n: "1.2", h: "NHMUK", ...x });
  const page = { short: "B", gone: [], species: [{ s: "Aa b", a: "B, 1900", y: 1900, o: "", t: [t({})] }, { s: "Aa c", a: "B, 1910", y: 1910, o: "", t: [t({ x: 1 }), t({})] }] };
  const row = flowRows(page, "w")[0];
  assert.match(evidenceHtml(row, 1900, "A", fish, country, esc), /1 species.*Secret pool.*occurrence\/77/s);
  const kept = evidenceHtml(row, 1910, "A", fish, country, esc);
  assert.match(kept, /not shown/);
  assert.doesNotMatch(kept, /Secret|77|1\.2/);
  assert.equal(nearest(row, 1904), 1900);
});

test("only a page with reports chosen by hand has the chart, and each report belongs to a sender in the data", () => {
  assert.equal(flowHtml({ short: "A", species: [], gone: [] }, esc), "");
  assert.match(flowHtml({ ...p, ...extra }, esc), /68 are signed by/);
  const withChart = Object.entries<any>(read("src/frontend/data/people-pictures.json").people).filter(([, x]) => x.journeys);
  assert.deepEqual(withChart.map(([k]) => k).sort(), ["ichthyologists:boulenger", "ichthyologists:eigenmann", "ichthyologists:guenther", "ichthyologists:regan"]);
  for (const [key, { journeys }] of withChart) {
    const rows = flowRows(read(`src/frontend/data/ichthyologist-${key.split(":")[1]}.json`), "w").slice(0, ROWS).map((r) => r.key);
    for (const j of journeys) assert.ok(rows.includes(j.from) && /^https:\/\/(www\.biodiversitylibrary\.org|archive\.org\/details)\//.test(j.url), `${key} ${j.from}`);
  }
});
