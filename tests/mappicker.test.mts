import { test } from "node:test";
import assert from "node:assert/strict";
import { mapStats, pickerGroups, speciesInMaps, statsLine } from "../src/frontend/mappicker.ts";

const maps = [
  { id: "default", title: "Killifish (Cyprinodontiformes): worldwide", theme: "Fishes", description: "Killifish, livebearers and pupfishes" },
  { id: "crayfish", title: "Freshwater crayfish", theme: "Invertebrates", description: "Astacidae, Cambaridae" },
  { id: "dendrobatidae", title: "Poison dart frogs (Dendrobatidae)", theme: "Amphibians", description: "" },
  { id: "siluriformes", title: "Catfishes (Siluriformes)", theme: "Fishes", description: "Catfishes worldwide" },
  { id: "invasive-watch", title: "Invasive freshwater fishes", theme: "Invasive species", description: "" },
];

test("groups in the menu's theme order, filtered by every word", () => {
  assert.deepEqual(pickerGroups(maps, "").map(([t, l]) => [t, l.map((d: any) => d.id)]),
    [["Fishes", ["default", "siluriformes"]], ["Amphibians", ["dendrobatidae"]], ["Invertebrates", ["crayfish"]], ["Invasive species", ["invasive-watch"]]]);
  assert.deepEqual(pickerGroups(maps, "cat").map(([, l]) => l.map((d: any) => d.id)), [["siluriformes"]]);
  assert.deepEqual(pickerGroups(maps, "freshwater cray").map(([, l]) => l.map((d: any) => d.id)), [["crayfish"]]);
  assert.deepEqual(pickerGroups(maps, "pupf").map(([, l]) => l.map((d: any) => d.id)), [["default"]], "descriptions count");
  assert.deepEqual(pickerGroups(maps, "zzz"), []);
});

test("counts", () => {
  const s = mapStats({ current_version: "v1", counts: { occurrences: 514749, species: 1337 }, provenance: { gbif_doi: "10.1/x" } });
  assert.deepEqual(s, { records: 514749, species: 1337, version: "v1", doi: "10.1/x" });
  assert.equal(statsLine(s), "514,749 records · 1,337 species");
  assert.equal(statsLine(null), "");
  assert.equal(mapStats(null), null);
});

test("a species found in several maps is one line", () => {
  const rows = speciesInMaps([
    { datasetId: "cichlidae", datasetTitle: "Cichlids", kind: "species", label: "Oreochromis niloticus" },
    { datasetId: "invasive-watch", datasetTitle: "Invasive fishes", kind: "species", label: "Oreochromis niloticus" },
    { datasetId: "cichlidae", datasetTitle: "Cichlids", kind: "genus", label: "Oreochromis" },
  ], 5);
  assert.deepEqual(rows.map((r) => [r.label, r.kind, r.maps.map((m) => m.id)]),
    [["Oreochromis niloticus", "species", ["cichlidae", "invasive-watch"]], ["Oreochromis", "genus", ["cichlidae"]]]);
  assert.equal(speciesInMaps(Array.from({ length: 9 }, (_, i) => ({ datasetId: "a", datasetTitle: "A", kind: "species", label: `S ${i}` })), 3).length, 3);
});
