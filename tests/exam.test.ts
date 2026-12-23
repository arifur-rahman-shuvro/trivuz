import { test } from "node:test";
import assert from "node:assert/strict";
import { marks, percent, windowState } from "../lib/exam.ts";

test("marks with and without negative marking", () => {
  assert.equal(marks(1, 1, 3, 6, 0.5), 1.5);
  assert.equal(marks(20, 10, 30, 30, 0), 20);
  assert.equal(marks(0, 4, 4, 4, 0.25), -1);
  assert.equal(percent({ score: null, total_marks: 30 }), null);
});
test("availability window", () => {
  const now = Date.parse("2026-12-23T00:00:00Z");
  assert.equal(windowState({ opens_at: "2026-12-24T00:00:00Z", closes_at: null }, now), "upcoming");
  assert.equal(windowState({ opens_at: null, closes_at: "2026-12-23T00:00:00Z" }, now), "closed");
  assert.equal(windowState({ opens_at: null, closes_at: null }, now), "open");
});
