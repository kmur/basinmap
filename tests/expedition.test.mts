import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { byStation, isDated, parties, stopDate, stopPlace, suggestedHtml, type Trip } from "../src/frontend/expedition.ts";

test("a date says no more than the record", () => {
  assert.deepEqual([["1865-09-04/1865-09-07", "day"], ["1865-07-31", "day"], ["1865-12-29/1866-01-02", "day"], ["1865-10-01/1865-10-31", "month"], ["1865", "year"], ["", ""]].map(([d, how]) => stopDate({ d, how } as any)),
    ["September 4 to 7, 1865", "July 31, 1865", "December 29, 1865, to January 2, 1866", "October 1865", "1865, month not known", "No date"]);
});

test("the place in today's words, unless the museum was unsure of them", () => {
  assert.deepEqual(["Para [Belem and environs]", "Jatuarana [probably in Igarape or Lagoa SW of Parintins]", "Obidos, Rio Amazonas at Obidos"].map(stopPlace), ["Belem and environs", "Jatuarana", "Obidos, Rio Amazonas at Obidos"]);
});

test("the published stops: in order, of the journey's years, each record once and never a withheld one", () => {
  const read = (f: string) => JSON.parse(readFileSync(new URL(`../src/frontend/data/${f}.json`, import.meta.url), "utf8"));
  for (const [id, years, most] of [["thayer", /^186[56]/, "Louis Agassiz"], ["catherwood", /^1955/, "Matthew H. Hohn"], ["haseman", /^19(0[789]|10)/, ""], ["congo", /^19(09|1[0-5])/, ""], ["calhamazon", /^199[2-6]/, "Cristina Cox Fernandes"], ["tanganyika", /^194[67]/, "Max Poll"]] as [string, RegExp, string][]) {
    const t: Trip = read(`expedition-${id}`), dated = t.stops.filter(isDated), keys = t.stops.flatMap((s) => s.g);
    const mine = new Set(read("collectors").people.find((p: any) => p.id === id).records.filter((r: any) => !r.x).map((r: any) => r.g));
    assert.deepEqual(dated.map((s) => s.d), dated.map((s) => s.d).sort());
    assert.ok(t.stops.every((s) => !s.d || years.test(s.d)));
    assert.equal(new Set(keys).size, keys.length);
    assert.ok(keys.every((k) => mine.has(k)), "run expeditions.py after killi_collectors.py");
    assert.equal(parties(t.stops)[0]?.[0] || "", most);
  }
});

test("the records two museums could place together: of stations with a point, without a point of their own, and worded as a suggestion", () => {
  const read = (f: string) => JSON.parse(readFileSync(new URL(`../src/frontend/data/${f}.json`, import.meta.url), "utf8"));
  const t: Trip = read("expedition-tanganyika"), stop = new Map(t.stops.map((s) => [s.n, s]));
  const mine = new Map<number, any>(read("collectors").people.find((p: any) => p.id === "tanganyika").records.filter((r: any) => r.g).map((r: any) => [r.g, r]));
  assert.ok(t.suggested!.length > 100);
  for (const x of t.suggested!) {
    assert.deepEqual(stop.get(x.n)!.xy, x.xy);
    assert.ok(mine.get(x.g) && !mine.get(x.g).xy && !mine.get(x.g).x);
  }
  assert.equal(byStation(t.suggested!).reduce((n, s) => n + s.same.length + s.other.length, 0), t.suggested!.length);
  const html = suggestedHtml(t, { esc: String, folded: (rows) => rows.join("") });
  assert.match(html, /only a suggestion/);
  assert.match(html, /do not put these records on our maps/);
  assert.equal(suggestedHtml({ ...t, suggested: [] }, { esc: String, folded: (rows) => rows.join("") }), "");
});
