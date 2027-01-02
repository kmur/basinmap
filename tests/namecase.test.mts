// 2027-01-02: everyday names: places and persons keep their capitals, ordinary words lose those of a title (namecase.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { nameCase, properNames } from "../src/frontend/namecase.ts";
import { counted } from "../src/frontend/count.ts";

test("names of places get their capitals, other words lose those of a title", () => {
  for (const [from, to] of [["Guadaloupe Bass", "Guadalupe bass"], ["Rainbow Kilifish", "Rainbow killifish"], ["andean killfish", "Andean killifish"], ["Red Texas Cichlid", "Red Texas cichlid"],
    ["west texas shiner", "West Texas shiner"], ["Grand cayman limia", "Grand Cayman limia"], ["Rio Grande Longear Sunfish", "Rio Grande longear sunfish"], ["florida bass", "Florida bass"],
    ["Endler's guppy", "Endler's guppy"], ["jack dempsey", "Jack Dempsey"], ["Mammoth Cave crayfish", "Mammoth Cave crayfish"], ["False X-Ray Tetra", "False x-ray tetra"], ["lake trout", "Lake trout"]] as const) assert.equal(nameCase(from), to);
});

test("an ordinary word that is also part of a place stays small by itself", () => {
  assert.equal(nameCase("Black Creek Chub"), "Black creek chub");
  assert.equal(nameCase("Red-finned sea catfish"), "Red-finned sea catfish");
  assert.equal(nameCase("Porcupine River Stingray"), "Porcupine river stingray");
});

test("what is no everyday name is left as written", () => {
  assert.equal(properNames("Jaguarzinho"), "Jaguarzinho");
  assert.equal(properNames("Blauer Prachtkärpfling"), "Blauer Prachtkärpfling");
  assert.equal(nameCase(""), "");
});

test("one record, two records", () => {
  assert.deepEqual([counted(1, "record"), counted(0, "record"), counted("1", "person", "people"), counted(1204, "fish", "fishes")], ["1 record", "0 records", "1 person", "1,204 fishes"]);
});
