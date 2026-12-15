// 2026-12-14: Excel workbooks (.xlsx) in Your localities (src/frontend/xlsx.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dateStyles, excelDate, plainNumber, readXlsx, sharedStrings, sheetRows } from "../src/frontend/xlsx.ts";
import { pickTable, readTable, reviewRows, suggestMapping, tableToText } from "../src/frontend/localities.ts";

const book = () => readXlsx(readFileSync(new URL("./fixtures/collections.xlsx", import.meta.url)));

test("every sheet is read; the one with coordinates is the one kept", async () => {
  const sheets = await book();
  assert.deepEqual(sheets.map((s) => s.name), ["Read me", "Collections"]);
  const i = pickTable(sheets.map((s) => s.rows));
  assert.equal(sheets[i].name, "Collections");
});

test("numbers keep their digits, dates become ISO dates, text is unescaped, empty cells keep their column", async () => {
  const rows = (await book())[1].rows;
  assert.deepEqual(rows[0], ["Code", "Population", "Lat", "Long", "Species", "Date", "Alt (m)"]);
  assert.deepEqual(rows[1], ["AD-25-625", "Route de Déhané", "3.4651283", "10.1260767", "Epiplatys infrafasciatus", "2025-03-01", "45"]);
  assert.equal(rows[2][1], "Olem & Co <stream>");
  assert.equal(rows[3][1], "", "an empty cell keeps the columns after it in place");
  assert.equal(rows[3][2], "N 04° 21.7637");
});

test("the workbook goes through Your localities like a pasted table", async () => {
  const sheets = await book();
  const t = readTable(tableToText(sheets[pickTable(sheets.map((s) => s.rows))].rows));
  const m = suggestMapping(t);
  assert.deepEqual([t.headers[m.lat], t.headers[m.lon], t.headers[m.species], t.headers[m.date], t.headers[m.id]], ["Lat", "Long", "Species", "Date", "Code"]);
  assert.deepEqual(reviewRows(t, m).map((r) => r.status), ["ok", "ok", "ok"]);
});

test("the small parts", () => {
  assert.equal(plainNumber("3.4651283000000002"), "3.4651283");
  assert.equal(plainNumber("-62.93"), "-62.93");
  assert.equal(excelDate(45717), "2025-03-01");
  assert.equal(excelDate(45717.5), "2025-03-01 12:00");
  assert.equal(excelDate(44255, true), "2025-03-01", "1904 date system");
  assert.deepEqual(sharedStrings('<sst><si><t>a &amp; b</t></si><si><r><t>rich </t></r><r><t>text</t></r></si><si/></sst>'), ["a & b", "rich text", ""]);
  const styles = '<styleSheet><numFmts><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="0.0000"/></numFmts>'
    + '<cellXfs count="4"><xf numFmtId="0"/><xf numFmtId="14" applyNumberFormat="1"/><xf numFmtId="164"/><xf numFmtId="165"/></cellXfs></styleSheet>';
  assert.deepEqual([...dateStyles(styles)], [1, 2]);
  const rows = sheetRows('<sheetData><row r="1"><c r="B1" t="inlineStr"><is><t>x</t></is></c><c r="D1"><v>1.5</v></c></row></sheetData>', [], new Set());
  assert.deepEqual(rows, [["", "x", "", "1.5"]]);
});
