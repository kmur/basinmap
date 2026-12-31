import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { countryCell, countryOf, placeNote, placeOn, usePlaces, type LabelPlace } from "../src/frontend/labelplaces.ts";
import { matching, sumOf, type Person } from "../src/frontend/collectors.ts";
import { speciesBy } from "../src/frontend/ichthyologists.ts";

const read = (name: string) => JSON.parse(readFileSync(new URL(`../src/frontend/data/${name}.json`, import.meta.url), "utf8"));
const table: LabelPlace[] = read("label-places").places;
usePlaces(table);
const id = (p: string, c: string) => placeOn({ p, c })?.id;
const name = (c: string) => ({ TZ: "Tanzania", ZM: "Zambia" } as any)[c] || c;

test("every entry has what a reader needs to check it", () => {
  assert.equal(new Set(table.map((q) => q.id)).size, table.length);
  for (const q of table) {
    assert.ok(q.now && q.why && q.what && q.c.length && q.c.every((c) => /^[A-Z]{2}$/.test(c)) && (q.g?.length || q.in.length && q.find), q.id);
    assert.match(q.source[1], /^(https:\/\/|\/)/, q.id);
    assert.ok(["documented", "likely", "open"].includes(q.sure), q.id);
    if (q.find) { assert.doesNotMatch(q.find, /[^\x20-\x7e]|[A-Z]/, q.id); new RegExp(q.find); }
    if (q.c.length > 1) assert.ok(q.why.length, q.id);
  }
});

test("Kinyamkolo is in Zambia, and the museum's Tanzania stays to be read", () => {
  const r = { p: "Kinyamkolo, Lake Tanganyika", c: "TZ" };
  assert.equal(countryOf(r), "ZM");
  assert.match(countryCell(r, name), /^Zambia<br .*the museum has Tanzania/);
  assert.match(placeNote(r), /Today: Niamkolo, by Mpulungu.*library\.soas\.ac\.uk/s);
});

test("a name counts only with the countries it belongs to, and with today's name on the label there is nothing to add", () => {
  assert.equal(id("Formosa", "TW"), "formosa");
  assert.equal(id("Formosa, Rio Preto", "BR"), undefined);
  assert.equal(id("Villa Bella", "BO"), "villa-bella-beni");
  assert.equal(id("Vua,  Lake Nyasa", "MW"), "nyasa");
  assert.equal(id("Vua, Lake Tanganyika", "MW"), "livua");
  assert.equal(id("Esiama", "GH"), undefined);
  assert.equal(id("Camanaos rapids.", "BR"), undefined);
  assert.equal(id("près de N'Dolo (Léopoldville)", "CD"), "leopoldville");
  assert.equal(placeNote({ p: "Villa Bella [Rio Amazonas at Parintins and environs]", c: "BR" }), "");
});

test("a lake on a border has no country of ours, and a place kept back or an aquarium has no note", () => {
  assert.equal(countryOf({ p: "Lake Kivu", c: "" }), "");
  assert.match(countryCell({ p: "Lake Kivu", c: "" }, name), /RW or CD.*the museum has none/);
  assert.equal(countryOf({ c: "ZZ" }), "");
  assert.equal(placeOn({ p: "Usumbura", c: "BI", x: 1 }), undefined);
  assert.equal(placeOn({ p: "Usumbura", c: "BI", a: 1 }), undefined);
});

test("both kinds of page count the same country, and a place is found under both names", () => {
  const row = { s: "A b", c: "TZ", m: "NHMUK", p: "Kinyamkolo, Lake Tanganyika" };
  assert.deepEqual(sumOf({ records: [row], named: [], after: [] } as unknown as Person).countries, [["ZM", 1]]);
  assert.deepEqual(speciesBy([{ s: "A b", a: "", y: 1900, o: "", t: [{ t: "Type", c: "TZ", p: row.p }] }], "c"), [["ZM", 1]]);
  for (const q of ["kinyamkolo", "niamkolo", "zambia", "tanzania"]) assert.equal(matching([row], q, name).length, 1, q);
});

test("a river that one collector's page gives another name has it on every page", () => {
  const RIVERS: [string, string, string][] = [["Ja River", "CM", "ja"], ["Benito River", "GQ", "benito"], ["Bumba River", "CM", "bumba"], ["Campo River", "CM", "campo"], ["Kribi River", "CM", "kribi"], ["Lobi River", "CM", "lobi"], ["Bagbwe River", "SL", "bagbwe"],
    ["Quanza River", "AO", "quanza"], ["Chiloango River", "AO", "chiloango"], ["Ethiop River", "NG", "ethiop"], ["Corbal River", "GW", "corbal"], ["Ogowe River", "GA", "ogowe"], ["Rio Parahyba", "BR", "parahyba"], ["Rio Hyutahy", "BR", "hyutahy"], ["Lake Nyasa", "MW", "nyasa"], ["Stanley Falls", "CD", "stanley-falls"]];
  for (const [p, c, want] of RIVERS) assert.equal(id(p, c), want, p);
  const people: Person[] = read("collectors").people;
  for (const p of people) for (const [label, , basin] of p.rivers || []) {
    const q = placeOn({ p: `${label} River`, c: ["CM", "GQ", "SL", "AO", "NG", "GW", "GA"].find((c) => placeOn({ p: `${label} River`, c })) || "" });
    if (q?.basin && basin) assert.equal(q.basin, basin, `${p.id}: ${label}`);
  }
});

test("Bates's fish from Arabia keeps its country and has its reason", () => {
  const r = read("collectors").people.find((p: Person) => p.id === "bates").records.find((x: any) => x.g === 1056657938);
  assert.equal(countryOf(r), "SA");
  assert.match(placeNote(r), /1934/);
});
