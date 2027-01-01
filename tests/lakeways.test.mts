import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { lakesHtml, type LakeWays } from "../src/frontend/lakeways.ts";
import { pageUnder, type PeopleIndex } from "../src/frontend/people.ts";

const esc = (s: any) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const doc: LakeWays = { lakes: { "bl-0001": "Lake Tanganyika", "bl-0003": "Lake Victoria" }, species: { K1: ["bl-0001"] }, genera: { Lates: [["bl-0001", 4], ["bl-0003", 1]] }, countries: { TZ: ["bl-0001", "bl-0003"], CD: ["bl-0001"] }, basins: { "106": ["bl-0009"] } };

test("from a species, a genus and a country to the lakes", () => {
  assert.equal(lakesHtml(doc, "species", "K1", esc), 'Recorded in <a href="/lake?id=bl-0001&amp;species=K1">Lake Tanganyika</a>.');
  assert.match(lakesHtml(doc, "genera", "Lates", esc), /Tanganyika<\/a> \(4 species\) and <a[^>]*>Lake Victoria<\/a> \(1 species\)\.$/);
  assert.match(lakesHtml(doc, "countries", "TZ", esc), /^Lakes with a page here: /);
  assert.match(lakesHtml(doc, "countries", "CD", esc), /^A lake with a page here: /);
  for (const none of [lakesHtml(doc, "species", "constructor", esc), lakesHtml(null, "species", "K1", esc), lakesHtml(doc, "basins", "106", esc)]) assert.equal(none, "");
});

test("the real lakes: what is only in the rivers around, or needs checking, is not in the lake", () => {
  const out = JSON.parse(execFileSync("python3", ["-c", `
import sys, json, tempfile, pathlib
sys.path.insert(0, "scripts")
import build_dist as b
with tempfile.TemporaryDirectory() as t:
    b.lake_ways(b.FRONTEND_DIR / "data", pathlib.Path(t)); print(pathlib.Path(t, "lake-ways.json").read_text())`], { encoding: "utf8", maxBuffer: 1e8 })) as LakeWays;
  const lake = JSON.parse(readFileSync("src/frontend/data/lake-bl-0001.json", "utf8"));
  const inside = new Set(lake.species.filter((s: any) => ["published", "recorded"].includes(s.ev) && !s.home && !s.said).map((s: any) => s.k));
  for (const s of [...lake.species, ...lake.elsewhere]) assert.equal((out.species[s.k] || []).includes("bl-0001"), inside.has(s.k), s.n);
  assert.ok(out.countries.BI.includes("bl-0001"));
});

test("one person, one page, whatever role the address asks for", () => {
  const x = { v: "", authors: [], labels: {}, people: [["Max Poll", "", "/ichthyologists?who=poll", ""], ["Francis Day and his artists", "", "", "/illustrators?who=day"], ["Francis Day", "", "/ichthyologists?who=day", ""]] } as PeopleIndex;
  assert.equal(pageUnder(x, "poll", "/collector"), "/ichthyologists?who=poll");
  assert.equal(pageUnder(x, "poll", "/ichthyologists"), "");
  assert.equal(pageUnder(x, "day", "/collector"), "/ichthyologists?who=day");
  assert.equal(pageUnder(x, "day", "/illustrators"), "");
  for (const id of ["", "pol", "nobody"]) assert.equal(pageUnder(x, id, "/collector"), "");
  assert.equal(pageUnder(null, "poll", "/collector"), "");
});
