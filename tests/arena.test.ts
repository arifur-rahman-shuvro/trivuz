import { test } from "node:test";
import assert from "node:assert/strict";
import { clock, nextTier, place, tier } from "../lib/arena.ts";

test("tier stays hidden during placement matches", () => {
  assert.equal(tier(1400, 4), "Unranked");
  assert.equal(tier(0, 5), "Novice III");
  assert.equal(tier(999, 5), "Apprentice II");
  assert.equal(tier(1000, 5), "Apprentice I");
  assert.equal(tier(1600, 9), "Master");
  assert.equal(tier(1800, 9), "Luminary");
  assert.deepEqual(nextTier(1125), { name: "Scholar I", need: 25, percent: 50 });
  assert.equal(nextTier(1900), null);
});

test("clock counts down, then times the current question", () => {
  const starts_at = "2026-01-01T00:00:10Z", start = Date.parse(starts_at);
  const m = { starts_at, seconds: 30, gap: 4, position: 0 };
  assert.deepEqual(clock(m, start - 2500), { countdown: 3, left: 0 });
  assert.deepEqual(clock({ ...m, position: 1 }, start + 5000), { countdown: 0, left: 25 });
  assert.deepEqual(clock({ ...m, position: 2 }, start + 36000), { countdown: 0, left: 28 });
  assert.deepEqual(clock({ ...m, position: 1 }, start + 32000), { countdown: 0, left: 0 });
});

test("places read naturally", () => {
  assert.deepEqual([1, 2, 3, 4, 11].map(place), ["1st", "2nd", "3rd", "4th", "11th"]);
});
