import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { collectorsIn, samplingHtml, samplingOf, samplingShort, samplingText, share } from "../src/frontend/sampling.ts";

const esc = (s: any) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const list = (id: string, n: number, years: any, datasets: any[] = [], specimens = 0) => ({ id, entry: { basin: { occurrence_count: n }, temporal_histogram: years, datasets, basis_of_record: { PRESERVED_SPECIMEN: specimens } } });

test("eras, records without a year and the middle year, over all maps; the watch list is not counted again", () => {
  const s = samplingOf([list("a", 10, { 1910: 5, 1949: 1, 1950: 1 }), list("b", 5, { 1999: 1, 2000: 4 }), list("invasive-watch", 90, { 2020: 90 }), { id: "c", entry: null }]);
  assert.equal(s.records, 15);
  assert.deepEqual(s.eras.map((e) => e.n), [6, 2, 4, 3]);
  assert.equal(s.dated, 12);
  assert.equal(s.median, 1949);
  assert.equal(samplingShort(s), "records from several periods");
});

test("the sentence says when most records were made, and the longest silence", () => {
  const said = (y: any, n = 0) => samplingText(samplingOf([list("a", n || Object.values(y as Record<string, number>).reduce((a, b) => a + b, 0), y)]), 2026);
  assert.match(said({ 1912: 30, 1958: 5, 2010: 2 }), /^Most of these records are from before 1950\. .* None is dated between 1958 and 2010\.$/);
  assert.match(said({ 1912: 51, 1960: 49 }), /^About half of these records are from before 1950/);
  assert.match(said({ 1970: 20 }), /1950 to 1999.*None is dated after 1970\.$/);
  assert.match(said({ 2015: 20 }), /2000 or later/);
  assert.doesNotMatch(said({ 2015: 20 }), /None is dated/);
  assert.match(said({ 2015: 20 }, 100), /^Most of these records give no year/);
  assert.match(said({}, 4), /^None of these records gives a year/);
  assert.match(said({ 2015: 3 }), /only 3 records/);
});

test("shares are never rounded to nothing or to all", () => {
  assert.equal(share(1, 1000), "under 1%");
  assert.equal(share(999, 1000), "over 99%");
  assert.equal(share(0, 10), "0%");
  assert.equal(share(10, 10), "100%");
});

test("one publisher under several keys is one source; names are escaped", () => {
  const s = samplingOf([list("a", 10, { 2001: 10 }, [{ datasetName: "iNat <x>", datasetKey: "1", count: 4 }, { datasetName: "iNat <x>", datasetKey: "2", count: 3 }, { datasetName: "Museum", datasetKey: "3", count: 3 }], 3)]);
  assert.deepEqual(s.sources, [{ name: "iNat <x>", n: 7 }, { name: "Museum", n: 3 }]);
  const html = samplingHtml(s, [], 2026, esc);
  assert.match(html, /iNat &lt;x&gt; \(70%\); Museum \(30%\)\. Preserved specimens: 30%/);
  assert.doesNotMatch(html, /<dt>Collectors|No year given/);
  assert.equal(samplingHtml(samplingOf([]), [], 2026, esc), "");
});

test("collectors: only those with a page, added up over a river's basins", () => {
  const doc = { people: { thys: "Dirk Thys", bates: "George Bates" }, basins: { 1: [["thys", 5, 1964, 1970], ["bates", 2, 0, 0], ["nobody", 9, 1900, 1900]], 2: [["thys", 1, 1959, 1959], ["bates", 1, 1905, 1905]] } };
  const here = collectorsIn(doc, ["1", "2", "3"]);
  assert.deepEqual(here, [{ id: "thys", name: "Dirk Thys", n: 6, from: 1959, to: 1970 }, { id: "bates", name: "George Bates", n: 3, from: 1905, to: 1905 }]);
  assert.match(samplingHtml(samplingOf([list("a", 1, { 1960: 1 })]), here, 2026, esc), /collector\?who=thys">Dirk Thys<\/a> 6 \(1959–1970\)/);
  assert.deepEqual(collectorsIn(null, ["1"]), []);
});

test("basin-collectors.json fits the people of collectors.json", () => {
  const read = (f: string) => JSON.parse(readFileSync(new URL(`../src/frontend/data/${f}`, import.meta.url), "utf8"));
  const doc = read("basin-collectors.json"), people = new Map(read("collectors.json").people.map((p: any) => [p.id, p]));
  for (const [id, name] of Object.entries(doc.people)) assert.equal((people.get(id) as any)?.name, name, `${id}: run data-pipeline/basin_collectors.py again`);
  for (const rows of Object.values(doc.basins) as any[]) for (const [id, n] of rows) assert.ok(doc.people[id] && n > 0);
});
