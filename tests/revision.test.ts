import { test } from "node:test";
import assert from "node:assert/strict";
import { summarize, type Rev } from "../lib/revision.ts";

const row = (due: string, extra: Partial<Rev> = {}): Rev => ({ question_id: due, topic_id: "t", difficulty: "easy", state: "learning", wrong: 1, streak: 0, due, today: "2026-12-30", ...extra });

test("overdue counts as today and the calendar crosses the year", () => {
  const s = summarize([row("2026-12-01"), row("2026-12-30"), row("2027-01-02", { wrong: 3, state: "mastered" }), row("2027-02-01", { difficulty: "hard" })]);
  assert.equal(s.due, 2);
  assert.equal(s.week, 3);
  assert.equal(s.upcoming[3].day, "2027-01-02");
  assert.equal(s.repeated, 1);
  assert.equal(s.hard, 1);
  assert.deepEqual(s.states, { learning: 3, reviewing: 0, mastered: 1 });
});
test("nothing to revise", () => {
  assert.equal(summarize([]).due, 0);
  assert.equal(summarize([]).upcoming.length, 0);
});
