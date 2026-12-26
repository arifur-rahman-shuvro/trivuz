import { test } from "node:test";
import assert from "node:assert/strict";
import { previewQuestions } from "../lib/import.ts";

test("previews one block or many, and survives bad shapes", () => {
  const q = { question: "Q", options: ["a", "b", 3, "d"], answer: " b " };
  assert.deepEqual(previewQuestions({ questions: [q] })[0], { question: "Q", stimulus: "", statements: [], options: ["a", "b", "3", "d"], answer: "B" });
  assert.equal(previewQuestions([{ questions: [q] }, { questions: [q, q] }]).length, 3);
  assert.equal(previewQuestions({ questions: [null] })[0].question, "");
  assert.equal(previewQuestions({ level: "SSC" }).length, 0);
});
