import { test } from "node:test";
import assert from "node:assert/strict";
import { blank, problems, reorder, toItem } from "../lib/form.ts";

const d = { ...blank(), question: "Q", correct: 1, options: ["a", "b", "c", "d"].map((text) => ({ text, why: "" })) };

test("a complete draft has no problems and becomes an importer item", () => {
  assert.deepEqual(problems(d), []);
  const item = toItem({ ...d, statements: "one\n\n two ", seconds: "45" });
  assert.equal(item.answer, "B");
  assert.deepEqual(item.statements, ["one", "two"]);
  assert.deepEqual(item.option_explanations, []);
  assert.equal(item.suggested_time_limit_seconds, 45);
  assert.equal("suggested_time_limit_seconds" in toItem(d), false);
});

test("problems are named", () => {
  assert.equal(problems(blank()).length, 3);
  assert.equal(problems({ ...d, seconds: "5" }).length, 1);
});

test("the right answer follows its text", () => {
  assert.equal(reorder(d, 1, 0).correct, 0);
  assert.equal(reorder(d, 0, null).correct, 0);
  assert.equal(reorder(d, 1, null).correct, -1);
});
