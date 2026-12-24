import { test } from "node:test";
import assert from "node:assert/strict";
import { levelProgress, mastery, prestige, xpForLevel } from "../lib/xp.ts";

test("levels grow with the database rule", () => {
  assert.equal(xpForLevel(1, 50), 0);
  assert.equal(xpForLevel(2, 50), 100);
  assert.equal(xpForLevel(4, 50), 600);
  assert.deepEqual(levelProgress(645, 4, 50), { into: 45, need: 400, percent: 11 });
});

test("mastery needs enough questions and most of them correct", () => {
  assert.equal(mastery(10, 0, 0), 0);
  assert.equal(mastery(10, 3, 3), 1);
  assert.equal(mastery(10, 10, 8), 3);
  assert.equal(mastery(10, 10, 9), 4);
  assert.equal(mastery(3, 3, 3), 3);
  assert.equal(prestige(50), 0);
  assert.equal(prestige(51), 1);
});
