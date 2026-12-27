import assert from "node:assert/strict";
import test from "node:test";
import { drawnOn, figure, finding, nameRests, speciesDrawn } from "../src/frontend/illustrators.ts";
import type { Drawing } from "../src/frontend/illustrators.ts";

const one = (x: Partial<Drawing>): Drawing => ({ id: "a", as: "Cichla n.sp.", holder: "Library", no: "1", url: "https://example.org/1", rights: "Public domain", rightsUrl: "https://example.org/r", img: "/a.jpg", w: 4, h: 3, ...x });
const rows = [one({ s: "Cichla temensis", k: "X1", how: "name", date: "1865-08-23", place: "Porto de Moz" }), one({ id: "b", s: "Cichla temensis", k: "X1" }), one({ id: "c", as: "Loricaria", date: "1865-09" })];

test("a date says no more than the catalogue", () => {
  assert.deepEqual(["1865-08-23", "1865-08", "1865", ""].map(drawnOn), ["23 August 1865", "August 1865", "1865", ""]);
});
test("drawings are found by old name, today's name, place and date", () => {
  assert.deepEqual(finding(rows, "temensis").map((d) => d.id), ["a", "b"]);
  assert.deepEqual(finding(rows, "loricaria september").map((d) => d.id), ["c"]);
  assert.equal(finding(rows, "").length, 3);
});
test("a drawing without today's name counts for no species", () => {
  assert.deepEqual(speciesDrawn(rows), [{ s: "Cichla temensis", k: "X1", n: 2 }]);
  assert.match(nameRests(rows[2]), /^Not matched/);
  assert.match(nameRests(rows[0]), /nobody has checked/);
});
test("a figure names the holder, number and rights, and escapes labels", () => {
  const html = figure(one({ as: "<b>" }), "Someone");
  assert.ok(!html.includes("<b>"));
  for (const s of ["Library, 1", "Public domain", "https://example.org/r"]) assert.ok(html.includes(s));
});
