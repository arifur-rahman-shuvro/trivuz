import { test } from "node:test";
import assert from "node:assert/strict";
import { breakdown } from "../lib/score.ts";

test("adds up a match the way the server scored it", () => {
  const b = breakdown([
    { result: "correct", ms: 4000, seconds: 30, base: 100, bonus: 10 },
    { result: "wrong", ms: 8000, seconds: 30, base: -25, bonus: 0 },
    { result: "timeout", ms: 30000, seconds: 30, base: -5, bonus: 0 },
  ]);
  assert.deepEqual(b, { correct: 1, wrong: 1, skipped: 0, timeout: 1, earned: 100, lost: -30, bonus: 10, total: 80, accuracy: 50, averageSeconds: 6 });
  assert.equal(breakdown([]).accuracy, null);
});
