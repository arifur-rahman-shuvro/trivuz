import { test } from "node:test";
import assert from "node:assert/strict";
import { compare, months, sum, weekOf, weeks, type Row } from "../lib/analytics.ts";

const row = (day: string, n: number, correct: number): Row => ({ day, topic_id: "t", difficulty: "easy", source: "practice", n, correct, checked: n, seconds: n * 20 });
const rows = [row("2026-11-20", 10, 4), row("2026-12-21", 5, 5), row("2026-12-24", 5, 3)];

test("accuracy and pace", () => {
  assert.deepEqual(sum(rows), { n: 20, correct: 12, checked: 20, seconds: 400, accuracy: 60, pace: 20 });
  assert.equal(sum([]).accuracy, null);
});

test("weeks start on Monday and months are counted back", () => {
  assert.equal(weekOf("2026-12-24"), "2026-12-21");
  assert.equal(weekOf("2026-12-27"), "2026-12-21");
  assert.deepEqual(weeks(rows, "2026-12-24", 2).map((w) => w.n), [0, 10]);
  assert.deepEqual(months(rows, "2026-12-24", 3).map((m) => [m.month, m.n]), [["2026-10", 0], ["2026-11", 10], ["2026-12", 10]]);
});

test("the last 30 days are compared with the 30 before", () => {
  const c = compare(rows, "2026-12-24");
  assert.equal(c.now.accuracy, 80);
  assert.equal(c.then.accuracy, 40);
});
