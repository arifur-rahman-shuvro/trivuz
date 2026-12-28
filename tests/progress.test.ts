import { test } from "node:test";
import assert from "node:assert/strict";
import { boardTopics, breakdown, dayGrid } from "../lib/progress.ts";

const tree = [{ id: "s", level: "SSC", name: "Bio", chapters: [{ id: "c", name: "Cell", topics: [{ id: "a", name: "DNA" }, { id: "b", name: "ATP" }] }] }] as never;
const row = (topic_id: string, correct: number, difficulty = "easy") => ({ day: "2026-12-28", topic_id, difficulty, source: "practice" as const, n: 10, correct, checked: 10, seconds: 100 });

test("topics split into strong and weak", () => {
  const b = breakdown([row("a", 9), row("b", 3, "hard")], tree);
  assert.deepEqual(b.strong.map((t) => t.name), ["DNA"]);
  assert.deepEqual(b.weak.map((t) => t.name), ["ATP"]);
  assert.deepEqual(b.byDifficulty.map((d) => d.name), ["Easy", "Hard"]);
});

test("board topics are ordered by question count", () => {
  const c = (topic_id: string, total: number) => ({ topic_id, total, board: "Dhaka", year: 2025, difficulty: "easy", unused: 0, incorrect: 0, bookmarked: 0 });
  assert.deepEqual(boardTopics([c("a", 1), c("b", 5)], tree).map((t) => t.name), ["ATP", "DNA"]);
});

test("the day grid ends today and leaves later days empty", () => {
  const g = dayGrid({ today: "2026-12-30", rows: [], attempts: [] }, 2);
  assert.equal(g.length, 14);
  assert.equal(g[9]!.day, "2026-12-30");
  assert.equal(g[10], null);
});
