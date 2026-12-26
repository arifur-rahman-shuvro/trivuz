import { test } from "node:test";
import assert from "node:assert/strict";
import { statementHint } from "../lib/statements.ts";

const o = ["i ও ii", "i ও iii", "ii ও iii", "i, ii ও iii"];
test("names the statement that was misjudged", () => {
  assert.equal(statementHint(o, 0, 1), "You counted ii as correct, but it is not. You left out iii.");
  assert.equal(statementHint(o, 3, 0), "You counted iii as correct, but it is not.");
});
test("says nothing for a right answer or ordinary options", () => {
  assert.equal(statementHint(o, 1, 1), null);
  assert.equal(statementHint(["Dhaka", "Khulna"], 0, 1), null);
});
