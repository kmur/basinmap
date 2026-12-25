import test from "node:test";
import assert from "node:assert/strict";
import { chosenFish, placeCsv, placeLife, placesAsked, statesOnly } from "../src/frontend/place.ts";

const sp = (key: string, name: string, count: number, family = "", iucn = "LC") => ({ key, name, count, family, iucn });
const doc = (...countries: any[]) => ({ countries: countries.map(([code, species]) => ({ code, continent: "NA", species })) });
const maps = [
  { id: "invasive-watch", title: "Watch list", doc: doc(["MX", [sp("O1", "Oreochromis niloticus", 900, "Cichlidae"), sp("W1", "Channa argus", 3, "Channidae")]]) },
  { id: "default", title: "Killifish", doc: doc(["MX", [sp("K1", "Fundulus zebrinus", 10), sp("K2", "Aphyosemion australe", 2), sp("K3", "Cyprinodon alvarezi", 5, "", "EW")]]) },
  { id: "cichlidae", title: "Cichlids", doc: doc(["MX", [sp("O1", "Oreochromis niloticus", 790, "Cichlidae"), sp("C1", "Herichthys minckleyi", 20, "Cichlidae", "EN")]], ["GT", [sp("C1", "Herichthys minckleyi", 1, "Cichlidae", "EN")]]) },
  { id: "siluriformes-base", title: "A test copy", doc: doc(["MX", [sp("X", "Ictalurus punctatus", 1)]]) },
  { id: "crayfish", title: "Crayfish", doc: doc(["MX", [sp("P", "Procambarus clarkii", 7)]]) },
  { id: "gobies", title: "Gobies", doc: doc(["MX", [sp("S", "Gobius niger", 4)]]) },
  { id: "salmonidae", title: "Not read", doc: null },
];
const lite = { species: { K2: ["Lyretail", "", "71 72"], O1: ["Nile tilapia", "MX!", ""], S: ["Black goby", "", "", 1] } };

test("every species once, in its group; strays, sea fishes and other animals apart", () => {
  const l = placeLife(maps, ["MX"], lite);
  assert.deepEqual(l.fishes.map((g) => [g.id, g.species, g.records, g.threatened]), [["cichlid", 2, 810, 1], ["killi", 2, 15, 0], ["labyrinth", 1, 3, 0]]);
  assert.deepEqual(l.fishes[2].maps.map((m) => m.id), ["invasive-watch"], "the watch list only for what no other map has");
  assert.deepEqual(l.others.map((g) => [g.id, g.species]), [["crayfish", 1]]);
  assert.deepEqual([l.sea.map((s) => s.key), l.doubtful.map((s) => s.key)], [["S"], ["K2"]]);
  assert.deepEqual(l.species.filter((s) => s.listed).map((s) => s.common), ["Nile tilapia"]);
});

test("several places: a species of both counts once, each map's link only names places it has", () => {
  const l = placeLife(maps, ["MX", "GT"], lite);
  assert.equal(l.species.find((s) => s.key === "C1")!.count, 21);
  assert.deepEqual(l.fishes.map((g) => g.maps[0].codes), [["MX", "GT"], ["MX"], ["MX"]]);
});

test("the address", () => {
  assert.equal(placesAsked("west-africa").region!.name, "West Africa");
  assert.deepEqual(placesAsked("mx,US-CA,<b>").codes, ["MX", "US-CA"]);
  assert.deepEqual(placesAsked(null), { region: null, codes: [] });
});

test("a state's list with its names", () => {
  const got = statesOnly({ species: { K1: ["Fundulus zebrinus", "Fundulidae", "LC"] }, states: [{ code: "US-TX", name: "Texas", country: "US", species: [["K1", 4]] }, { code: "US-CA", species: [] }] }, ["US-TX"]);
  assert.deepEqual([got.length, got[0].kind, got[0].species], [1, "state", [sp("K1", "Fundulus zebrinus", 4, "Fundulidae")]]);
  assert.deepEqual(statesOnly(null, ["US-TX"]), []);
});

test("the list: by group, by words, as a table", () => {
  const { species } = placeLife(maps, ["MX"], lite);
  assert.deepEqual(chosenFish(species, "", "").some((s) => s.group === "crayfish"), false);
  assert.deepEqual(chosenFish(species, "cichlid", "nile").map((s) => s.key), ["O1"]);
  assert.match(placeCsv(species), /Oreochromis niloticus,Nile tilapia,Cichlids,Cichlidae,790,LC,yes,cichlidae,O1/);
});
