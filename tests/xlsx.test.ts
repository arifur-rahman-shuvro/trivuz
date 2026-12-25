import { test } from "node:test";
import assert from "node:assert/strict";
import { sheetToTable } from "../lib/xlsx.ts";
import { parseTable } from "../lib/csv.ts";

test("cells keep their column, shared and inline text are read, and special characters survive", () => {
  const sheet = `<sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="inlineStr"><is><t>x &amp; y</t></is></c></row>
    <row r="2"><c r="A2"><v>12</v></c><c r="B2" t="s"><v>1</v></c><c r="C2"/></row></sheetData>`;
  const table = sheetToTable(sheet, ["question", 'say "hi"\nnow']);
  assert.deepEqual(parseTable(table), [["question", "", "x & y"], ["12", 'say "hi"\nnow', ""]]);
});
