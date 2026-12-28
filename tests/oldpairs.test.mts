import test from "node:test";
import assert from "node:assert/strict";
import { buildTaxonEntries } from "../src/frontend/explore.ts";
import { withGuesses } from "../src/frontend/crosssearch.ts";
import { arrange, speciesItems } from "../src/frontend/globalsearch.ts";
import { speciesInMaps } from "../src/frontend/mappicker.ts";
import { guessSpecies } from "../src/frontend/oldpairs.ts";

const row = (key: string, name: string, occurrence_count = 5) => ({ key, name, genus: name.split(" ")[0], family: "Nothobranchiidae", occurrence_count });
const entries = buildTaxonEntries({ species: [row("1", "Aphyosemion batesii"), row("2", "Fundulopanchax gardneri", 90), row("3", "Nothobranchius rachovii"), row("4", "Aphyosemion australe")] },
  { aliases: { "aphyosemion kunzi": "1", "fundulopanchax kunzi": "1", "raddaella batesii": "1", "aphyosemion gardneri": "2" } });
const got = (q: string) => guessSpecies(entries, q).map((g) => [g.entry.label, g.sure]);

test("a pair no list has: the fish that carried both words", () => {
  for (const q of ["Raddaella kunzi", "radaella kunzi", "Radella kunzi", "raddaella kunzii"]) assert.deepEqual(got(q), [["Aphyosemion batesii", true]], q);
  assert.equal(guessSpecies(entries, "radella kunzi")[0].why, "a guess: Aphyosemion kunzi is an old name of this fish, which has also been called Raddaella");
});

test("the second word alone, only in a genus of the same map; a genus spelled nearly right", () => {
  assert.deepEqual(got("Nothobranchius gardneri"), [["Fundulopanchax gardneri", false]]);
  assert.deepEqual(got("radaella"), [["Aphyosemion batesii", false]]);
  for (const q of ["Salmo gardneri", "aphyosemion", "santa ana", "brown trout", "raddaella xyz", "radaella ku", ""]) assert.deepEqual(got(q), [], q);
});

test("shown only when no map has the name, says that it is a guess, and stands behind what has the name", () => {
  const groups = [{ id: "default", title: "Killifish", entries }];
  const real = [{ datasetId: "x", datasetTitle: "X", kind: "species", label: "Raddaella kunzi", detail: "" }];
  assert.equal(withGuesses(real, groups, "Raddaella kunzi"), real);
  const items = speciesItems(speciesInMaps(withGuesses([], groups, "Raddaella kunzi"), 6), "default", () => "", 6);
  assert.match(items[0].detail, /^a guess: Aphyosemion kunzi is an old name of this fish/);
  assert.equal(items[0].guess, true);
  const river: any = { group: "basins", label: "Salmon River", detail: "", act: {} };
  assert.deepEqual(arrange([...items, river]).map((g) => g.items[0].label), ["Salmon River", "Aphyosemion batesii"]);
});
