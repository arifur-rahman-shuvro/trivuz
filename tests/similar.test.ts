import { test } from "node:test";
import assert from "node:assert/strict";
import { nearDuplicates } from "../lib/similar.ts";

const q = (id: string, stem: string, options = ["Newton", "Joule", "Watt", "Pascal"]) => ({ id, stem, options });

test("finds small wording changes, in English and Bangla", () => {
  const bank = [q("a", "What is the SI unit of force in physics?"), q("c", "পদার্থবিজ্ঞানে বলের এসআই একক কোনটি?")];
  const found = nearDuplicates([q("b", "What is the SI unit of force, in Physics ?"), q("d", "পদার্থবিজ্ঞানে বলের এস.আই একক কোনটি")], bank);
  assert.deepEqual(found.map((m) => [m.a, m.b]), [["b", "a"], ["d", "c"]]);
});

test("keeps questions that ask something else", () => {
  const bank = [q("a", "A car moves 20 m in 4 s. What is its speed?"), q("b", "Which of these is a vector quantity?", ["Force", "Mass", "Time", "Speed"])];
  assert.equal(nearDuplicates([q("c", "A car moves 30 m in 5 s. What is its speed?")], bank).length, 0);
  assert.equal(nearDuplicates([q("d", "Which of these is a vector quantity?", ["Velocity", "Energy", "Work", "Area"])], bank).length, 0);
  assert.equal(nearDuplicates([q("e", "What is the SI unit of power?")], bank).length, 0);
});

test("compares incoming questions with each other", () => {
  const found = nearDuplicates([q("1", "What is the SI unit of force in physics?"), q("2", "What is the SI unit of force in physics")]);
  assert.deepEqual(found.map((m) => [m.a, m.b]), [["2", "1"]]);
});
