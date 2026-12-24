import { test } from "node:test";
import assert from "node:assert/strict";
import { battle, daysLeft } from "../lib/quests.ts";

test("boss health falls with right answers and lives with wrong ones", () => {
  const answers = [{ right: true }, { right: false }, { right: true }, { right: null }];
  assert.deepEqual(battle({ need: 4, lives: 3 }, answers), { right: 2, wrong: 1, lives: 2, hp: 50, won: false, out: false });
  assert.equal(battle({ need: 2, lives: null }, answers).won, true);
  assert.equal(battle({ need: 9, lives: 1 }, answers).out, true);
});

test("days left counts today", () => {
  assert.equal(daysLeft("2026-12-25", "2026-12-24"), 1);
  assert.equal(daysLeft("2027-01-01", "2026-12-24"), 8);
});
