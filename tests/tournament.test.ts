import { test } from "node:test";
import assert from "node:assert/strict";
import { phase, rules, span, type Tournament } from "../lib/tournament.ts";

test("phase follows the registration window while published", () => {
  const t = { status: "published" as const, reg_opens_at: "2026-01-02T00:00:00Z", reg_closes_at: "2026-01-03T00:00:00Z" };
  assert.equal(phase(t, Date.parse("2026-01-01T00:00:00Z")), "Scheduled");
  assert.equal(phase(t, Date.parse("2026-01-02T12:00:00Z")), "Registration open");
  assert.equal(phase(t, Date.parse("2026-01-04T00:00:00Z")), "Registration closed");
  assert.equal(phase({ ...t, status: "verified" }), "Results verified");
});

test("rules match the settings", () => {
  const t = { format: "knockout", questions: 10, duration_min: 8, round_minutes: 1440, negative: 0.25, rounds: 3, reward_xp: 200 } as Tournament;
  const text = rules(t).join(" ");
  assert.match(text, /10 questions with 8 minutes, open for 1 day\./);
  assert.match(text, /loses 0\.25/);
  assert.match(text, /200 XP for 1st, 100 for 2nd, 50 for 3rd/);
  assert.equal(span(120), "2 hours");
  assert.equal(span(45), "45 minutes");
});
