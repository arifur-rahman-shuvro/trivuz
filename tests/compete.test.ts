import { test } from "node:test";
import assert from "node:assert/strict";
import { resetIn, season, short, winStreak } from "../modules/compete/record.ts";

test("season is the Dhaka calendar quarter", () => {
  assert.equal(season(new Date("2026-12-31T17:59:00Z")), "Q4 2026");
  assert.equal(season(new Date("2026-12-31T18:00:00Z")), "Q1 2027");
});

test("win streak counts back from the latest match", () => {
  assert.equal(winStreak([]), 0);
  assert.equal(winStreak([{ outcome: "win" }, { outcome: "win" }, { outcome: "loss" }, { outcome: "win" }]), 2);
  assert.equal(winStreak([{ outcome: "draw" }, { outcome: "win" }]), 0);
  assert.equal(winStreak([{ outcome: "win" }]), 1);
});

test("quest reset counts down to midnight in Dhaka", () => {
  assert.equal(resetIn("2026-12-29", Date.parse("2026-12-28T03:17:00Z")), "14h 43m");
  assert.equal(resetIn("2026-12-28", Date.parse("2026-12-28T09:00:00Z")), "0h 0m");
});

test("large XP is shortened without rounding up", () => {
  assert.deepEqual([short(115), short(1000), short(12499)], ["115", "1K", "12.4K"]);
});
