// 2027-01-02: what must hold for every lake page, whatever its data: the numbers at the top, the buttons above the list and the list
// of lakes count the same animals, and what is only possible is never counted as living there.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { addedSay, cardCounts, inLake, lakeCounts, rowsOf, subSays, tilesSay, type LakeRow } from "../src/frontend/lakepage.ts";
import { groupChipsHtml, standingChipsHtml, type LifeFilter } from "../src/frontend/lifeview.ts";
import { counts } from "../src/frontend/riverlife.ts";
import { isBlurred } from "../src/frontend/sensitive.ts";
import { publishedLists } from "../src/frontend/nativity.ts";

const read = (f: string): any => { try { return JSON.parse(readFileSync(new URL(`../src/frontend/data/${f}`, import.meta.url), "utf8")); } catch (_err) { return null; } };
const esc = (s: any) => String(s), none: LifeFilter = { group: "", standing: "", query: "" };
const pages = read("lake-pages.json"), lite = read("species-lite.json");
const nums = (html: string) => new Map([...html.matchAll(/data-life-(?:group|standing)="([^"]*)"[^>]*>[^<]* <span>(\d+)<\/span>(?: <small>\+(\d+))?/g)].map((m) => [m[1], [Number(m[2]), Number(m[3] || 0)]] as [string, number[]]));
const total = (m: Map<string, number[]>, i: number, skip: string[]) => [...m].filter(([k]) => !skip.includes(k)).reduce((a, [, v]) => a + v[i], 0);

for (const l of pages.lakes) test(`${l.id} ${l.name}: its numbers agree`, async () => {
  const d = read(`lake-${l.id}.json`), { life, rows } = rowsOf(d.species, d.basins, d.years, d.countries, lite, await publishedLists(String(d.basins[0][0])[0], async (u: string) => read(u.slice(1))), "its list", false, Boolean(d.history), d.about.sources, l.box);
  const c = lakeCounts(rows), by = new Map(rows.map((r) => [r.s.key, r] as [string, LakeRow]));
  // no animal twice, under one key or one name, also not under an older name that was joined
  const names = rows.flatMap((r) => [r.s.name, ...r.s.joined.map((j) => j.name)]), keys = rows.flatMap((r) => [...new Set([r.s.key, ...r.s.joined.map((j) => j.key)])]);
  assert.equal(new Set(names).size, names.length); assert.equal(new Set(keys).size, keys.length); assert.equal(keys.length, d.species.length);
  // the buttons: first numbers add up to the total at the top, second ones to those recorded only beside the lake
  const shown = { ...life, species: rows.filter((r) => r.ev !== "uncertain").map((r) => r.s) }, beside = { is: (s: any) => by.get(s.key)!.ev === "possible", says: "beside it" };
  const groups = nums(groupChipsHtml(shown, none, esc, beside)), stand = nums(standingChipsHtml(shown, none, esc, beside));
  assert.deepEqual(groups.get(""), [c.here, c.possible]);
  assert.deepEqual([total(groups, 0, [""]), total(groups, 1, [""])], [c.here, c.possible]);
  const apart = stand.has("wild") ? ["wild", "doubtful", "sea"] : ["doubtful", "sea"]; // "All native" holds the two kinds of native
  assert.deepEqual([total(stand, 0, apart), total(stand, 1, apart)], [c.here, c.possible]);
  assert.equal(stand.get("introduced")?.[0] || 0, c.introduced);
  // evidence: each counted animal is on the list or has a record inside the outline; what is only beside the lake is not counted
  for (const r of rows) { if (inLake(r)) assert.ok(r.ev === "published" || r.d.z[0] > 0, r.s.name); if (r.ev === "possible") assert.ok(!inLake(r)); }
  assert.equal(rows.length, c.here + c.possible + c.uncertain + rows.filter((r) => r.ev !== "uncertain" && !counts(r.s)).length);
  assert.match(subSays(rows), new RegExp(`^${c.here.toLocaleString("en-US")} species counted`));
  if (c.maybe) assert.match(tilesSay(rows, d.unseen).introduced, /possibly introduced/);
  // the list of lakes says the same, and the records read apart are all accounted for
  assert.deepEqual(l.counts, cardCounts(d, rows));
  for (const n of Object.values(d.added || {}) as Record<string, number>[]) assert.equal([...addedSay(n).matchAll(/(?<![A-Za-z])([\d,]+) /g)].reduce((a, m) => a + Number(m[1].replace(/,/g, "")), 0), Object.values(n).reduce((a, b) => a + b, 0));
  // no places for the animals whose places are kept back
  for (const s of d.species) if (isBlurred(s.n) || s.map === "crocodilians") assert.ok(!s.p?.length, s.n);
});
