import { test } from "node:test";
import assert from "node:assert/strict";
import {
  GROUP_PALETTE, MAX_GROUP_COLOURS, OTHER_GROUP_COLOUR, colourGroups, colourSignature, countFeatures, defaultDotMode,
  groupColourExpression, groupFilter, keyIndex, speciesGroups,
} from "../src/frontend/dotcolor.ts";

const ROWS = [
  { key: "A1", name: "Aphyosemion australe", family: "Nothobranchiidae", genus: "Aphyosemion", occurrence_count: 50 },
  { key: "A2", name: "Aphyosemion striatum", family: "Nothobranchiidae", genus: "Aphyosemion", occurrence_count: 30 },
  { key: "F1", name: "Fundulopanchax walkeri", family: "Nothobranchiidae", occurrence_count: 69 }, // genus from the name
  { key: "R1", name: "Kryptolebias marmoratus", family: "Rivulidae", genus: "Kryptolebias", occurrence_count: 400 },
  { key: "G1", name: "Gambusia affinis", family: "Poeciliidae", genus: "Gambusia", occurrence_count: 5000 },
  { key: "X1", name: "Nothing recorded", family: "Aplocheilidae", genus: "Nothing", occurrence_count: 0 },
  { key: "", name: "No key", family: "Fundulidae", occurrence_count: 3 },
];

test("groups from the species index, most recorded first", () => {
  const fam = speciesGroups(ROWS, "family");
  assert.deepEqual(fam.map((g) => [g.label, g.total, g.keys]), [
    ["Poeciliidae", 5000, ["G1"]], ["Rivulidae", 400, ["R1"]], ["Nothobranchiidae", 149, ["A1", "A2", "F1"]], ["Aplocheilidae", 0, ["X1"]],
  ]);
  const gen = speciesGroups(ROWS, "genus");
  assert.deepEqual(gen.map((g) => g.label), ["Gambusia", "Kryptolebias", "Aphyosemion", "Fundulopanchax", "Nothing"]);
  assert.equal(speciesGroups(ROWS, "one").length, 0);
});

test("default: family for several families, genus for one family, else one colour", () => {
  assert.equal(defaultDotMode(ROWS), "family");
  const cichlids = [
    { key: 1, name: "Oreochromis niloticus", family: "Cichlidae", occurrence_count: 9 },
    { key: 2, name: "Tilapia zillii", family: "Cichlidae", occurrence_count: 4 },
  ];
  assert.equal(defaultDotMode(cichlids), "genus");
  assert.equal(defaultDotMode([cichlids[0]]), "one");
  // A family with no records does not count.
  assert.equal(defaultDotMode([...cichlids, { key: 3, name: "Ghost fish", family: "Other", occurrence_count: 0 }]), "genus");
  assert.equal(defaultDotMode([]), "one");
});

test("families keep their colour wherever you look; genera are coloured by the view", () => {
  const fam = speciesGroups(ROWS, "family");
  const all = colourGroups(fam, "family", null);
  assert.deepEqual(all.map((g) => [g.label, g.colour]), fam.map((g, i) => [g.label, GROUP_PALETTE[i]]));
  // In a view with only Nothobranchiidae and Rivulidae, each keeps its release-wide colour.
  const idx = keyIndex(fam);
  const counts = countFeatures([{ properties: { speciesKey: "A1", count: 7 } }, { properties: { speciesKey: "F1" } },
    { properties: { speciesKey: "R1", count: 2 } }, { properties: { speciesKey: "ZZ", count: 4 } }, { properties: {} }], idx);
  assert.deepEqual([...counts], [["Nothobranchiidae", 8], ["Rivulidae", 2]]);
  const view = colourGroups(fam, "family", counts);
  assert.deepEqual(view.map((g) => [g.label, g.inView, g.colour]), [["Nothobranchiidae", 8, GROUP_PALETTE[2]], ["Rivulidae", 2, GROUP_PALETTE[1]]]);
  // Genera: the most recorded in view get the first colours.
  const gen = speciesGroups(ROWS, "genus");
  const gview = colourGroups(gen, "genus", countFeatures([{ properties: { speciesKey: "F1", count: 9 } }, { properties: { speciesKey: "A2", count: 3 } }], keyIndex(gen)));
  assert.deepEqual(gview.map((g) => [g.label, g.colour]), [["Fundulopanchax", GROUP_PALETTE[0]], ["Aphyosemion", GROUP_PALETTE[1]]]);
});

test("only the 10 most recorded get colours; the rest are grey", () => {
  const rows = Array.from({ length: 14 }, (_, i) => ({ key: i + 1, name: `Genus${String.fromCharCode(97 + i)} x`, family: `Fam${i}`, occurrence_count: 100 - i }));
  const g = colourGroups(speciesGroups(rows, "family"), "family", null);
  assert.equal(g.filter((x) => x.colour !== OTHER_GROUP_COLOUR).length, MAX_GROUP_COLOURS);
  assert.ok(g.slice(MAX_GROUP_COLOURS).every((x) => x.colour === OTHER_GROUP_COLOUR));
  assert.equal(new Set(GROUP_PALETTE).size, MAX_GROUP_COLOURS);
});

test("MapLibre expressions", () => {
  const fam = colourGroups(speciesGroups(ROWS, "family"), "family", null);
  assert.deepEqual(groupColourExpression(fam), ["match", ["to-string", ["get", "speciesKey"]],
    ["G1"], GROUP_PALETTE[0], ["R1"], GROUP_PALETTE[1], ["A1", "A2", "F1"], GROUP_PALETTE[2], ["X1"], GROUP_PALETTE[3], OTHER_GROUP_COLOUR]);
  assert.equal(groupColourExpression([]), OTHER_GROUP_COLOUR);
  assert.deepEqual(groupFilter(fam[2]), ["in", ["to-string", ["get", "speciesKey"]], ["literal", ["A1", "A2", "F1"]]]);
  assert.equal(groupFilter(null), null);
  assert.equal(colourSignature(fam.slice(0, 2)), `Poeciliidae=${GROUP_PALETTE[0]}|Rivulidae=${GROUP_PALETTE[1]}`);
});

test("vivid colours, no earth tones (2026-12-11)", () => {
  const hsl = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
    return { s: mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1)), l };
  };
  for (const c of GROUP_PALETTE) {
    const { s, l } = hsl(c);
    assert.ok(s >= 0.95, `${c} is fully saturated (browns, olives and muted tones are not)`);
    assert.ok(l >= 0.4 && l <= 0.8, `${c} is neither dark nor washed out`);
  }
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  for (let i = 0; i < GROUP_PALETTE.length; i++) for (let j = i + 1; j < GROUP_PALETTE.length; j++) {
    const [a, b] = [rgb(GROUP_PALETTE[i]), rgb(GROUP_PALETTE[j])];
    assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > 80, `${GROUP_PALETTE[i]} vs ${GROUP_PALETTE[j]}`);
  }
});

test("species as a dot colouring: one group per species, the 10 most recorded in view coloured (2026-12-13)", async () => {
  const D = await import("../src/frontend/dotcolor.ts");
  assert.ok(D.DOT_MODES.includes("species"));
  const rows = [{ key: 1, name: "Fundulus diaphanus", genus: "Fundulus", occurrence_count: 500 }, { key: 2, name: "Fundulus notatus", genus: "Fundulus", occurrence_count: 300 },
    { key: 3, name: "Gambusia affinis", genus: "Gambusia", occurrence_count: 26 }];
  const g = D.speciesGroups(rows, "species");
  assert.deepEqual(g.map((x: any) => [x.label, x.keys]), [["Fundulus diaphanus", ["1"]], ["Fundulus notatus", ["2"]], ["Gambusia affinis", ["3"]]]);
  const counts = D.countFeatures([{ properties: { speciesKey: 2, count: 9 } }, { properties: { speciesKey: 1, count: 2 } }], D.keyIndex(g), "species");
  assert.equal(counts.get("Fundulus notatus"), 9);
  const view = D.colourGroups(g, "species", counts);
  assert.equal(view[0].label, "Fundulus notatus", "ranked by records in view");
  assert.equal(view[0].colour, D.GROUP_PALETTE[0]);
  assert.equal(D.dotNoun("species", true), "species");
  assert.equal(D.dotNoun("genus", true), "genera");
  assert.equal(D.dotNoun("family", false), "family");
});

test("a map whose release gives most species no family is coloured by genus", () => {
  const rows = [
    { key: "a", name: "Cottus gobio", genus: "Cottus", family: "", occurrence_count: 900 },
    { key: "b", name: "Comephorus baikalensis", genus: "Comephorus", family: "Comephoridae", occurrence_count: 5 },
    { key: "c", name: "Procottus major", genus: "Procottus", family: "Abyssocottidae", occurrence_count: 5 },
  ];
  assert.equal(defaultDotMode(rows), "genus");
  assert.equal(defaultDotMode(rows.map((r) => ({ ...r, family: r.family || "Cottidae" }))), "family");
});
