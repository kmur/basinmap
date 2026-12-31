// Records whose place is only a country (src/frontend/guessedplaces.ts) and the file they are in.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { basinsWithout, colorsWithout, entryWithout, guessedClause, guessedNoteHtml, isGuessedPlace, parseGuessed, propsWithout, rowsWithout, GUESSED_FROM, type GuessedPlaces } from "../src/frontend/guessedplaces.ts";

const doc: GuessedPlaces = { asked: "2026-12-31", dataset: "d", maps: { loaches: "v1" }, points: [["CN", 38.073, 104.691, "403", "406", "408", { A: 3, B: 2 }]], unnamed: { loaches: { "406": 4 } }, lost: { A: 1 },
  less: { loaches: { "406": [9, 1, 1] } } };
const entry = { basin: { occurrence_count: 20, species_count: 3 }, countries: { CN: 20 }, species: [{ taxonKey: "A", scientificName: "Aa a", count: 3, far: 3 }, { taxonKey: "B", scientificName: "Bb b", count: 5 }, { taxonKey: "C", scientificName: "Cc c", count: 8 }] };

test("a basin's list: a species known there only by country goes, one with other records keeps those", () => {
  const e = entryWithout(entry, "loaches", "v1", "406", doc);
  assert.deepEqual(e.species.map((s: any) => [s.taxonKey, s.count]), [["B", 3], ["C", 8]]);
  assert.equal(e.basin.occurrence_count, 11); // 3 + 2 named, 4 not named to a species
  assert.equal(e.basin.species_count, 2);
  assert.deepEqual(e.countries, { CN: 11 });
  assert.equal(entryWithout(e, "loaches", "v1", "406", doc), e, "not twice");
  assert.equal(entry.species[1].count, 5, "the list read is not changed");
});

test("other basins, maps and releases stay as they are", () => {
  assert.equal(entryWithout(entry, "loaches", "v1", "499", doc), entry);
  assert.equal(entryWithout(entry, "loaches", "v2", "406", doc), entry);
  assert.equal(entryWithout(entry, "carps", "v1", "406", doc), entry);
  assert.equal(entryWithout(entry, "loaches", "v1", "406", null), entry);
  const expr = ["to-number", ["get", "species_count"], 0];
  assert.equal(colorsWithout(expr, "species_count", "loaches", "v2", doc), expr);
  assert.equal(colorsWithout(expr, "env_x", "loaches", "v1", doc), expr);
});

test("the numbers of the tiles, a species' basins and the index", () => {
  const p: any = propsWithout({ hybas_id: 406, occurrence_count: 20, species_count: 3, threatened_count: 1 }, "loaches", "v1", doc);
  assert.deepEqual([p.occurrence_count, p.species_count, p.threatened_count], [11, 2, 0]);
  assert.equal(propsWithout(p, "loaches", "v1", doc), p);
  assert.match(JSON.stringify(colorsWithout(["step", ["to-number", ["get", "species_count"], 0], "a", 1, "b"], "species_count", "loaches", "v1", doc)), /"match".*"406",1,0/);
  const b = basinsWithout({ level: 6, species: { A: [["406", 0, 3, 0]], B: [["406", 1990, 5, 0], ["777", 2000, 1, 0]] } }, "loaches", "v1", doc);
  assert.deepEqual(b.species, { A: [], B: [["406", 1990, 3, 0], ["777", 2000, 1, 0]] });
  const rows = rowsWithout([{ key: "A", occurrence_count: 3, basin_count: 1, bbox: [1, 1, 1, 1] }, { key: "C", occurrence_count: 8 }], "loaches", "v1", doc);
  assert.deepEqual(rows[0], { key: "A", occurrence_count: 0, basin_count: 0, bbox: null, country_only: 3 });
  assert.equal(rows[1].occurrence_count, 8);
});

test("a record, the map's filter and the note", () => {
  assert.equal(isGuessedPlace({ institutionCode: GUESSED_FROM }, 104.6911, 38.0732, doc), "CN");
  assert.equal(isGuessedPlace({ institutionCode: "CAS" }, 104.6911, 38.0732, doc), "");
  assert.equal(isGuessedPlace({ institutionCode: GUESSED_FROM }, 104.8, 38.0732, doc), "");
  assert.equal(guessedClause(null), null);
  assert.equal(guessedClause(doc)[2][1][0], "within");
  const html = guessedNoteHtml([entryWithout(entry, "loaches", "v1", "406", doc)], () => "China", (r) => r.name, String);
  assert.match(html, /9 records of 2 species not counted here/);
  assert.match(html, /middle of China/);
  assert.equal(guessedNoteHtml([entry], () => "", (r) => r.name, String), "");
});

test("the file: the desert basin of the audit, and nothing taken from Taiwan's own surveys", () => {
  const real = parseGuessed(JSON.parse(readFileSync(new URL("../src/frontend/data/guessed-places.json", import.meta.url), "utf-8")))!;
  assert.ok(real);
  const china = real.points.find((p) => p[0] === "CN")!;
  assert.equal(china[4], "4060050850");
  assert.ok(Object.keys(china[6]).length > 200);
  for (const [map, basins] of Object.entries(real.less)) for (const v of Object.values(basins)) assert.ok(v.every((n) => n >= 0) && v[2] <= v[1] && v[1] <= Math.max(v[0], 0), map);
  assert.ok(real.less["hillstream-loaches"]["4060046380"]?.[1] === undefined || real.less["hillstream-loaches"]["4060046380"][1] <= 1);
});
