import { test } from "node:test";
import assert from "node:assert/strict";
import { nextStep, type Signals } from "../lib/next.ts";

const none: Signals = { openSession: null, liveMatch: null, openExam: null, due: 0, weak: null, todayAnswered: 0, dailyTarget: 20 };

test("urgent things come first", () => {
  const all = { ...none, openSession: "s", liveMatch: "m", openExam: "Model test", due: 40 };
  assert.equal(nextStep(all).href, "/arena/match?id=m");
  assert.equal(nextStep({ ...all, liveMatch: null }).href, "/session?id=s");
  assert.equal(nextStep({ ...all, liveMatch: null, openSession: null }).title, "Model test");
});
test("revision, then weak topic, then the daily target", () => {
  assert.match(nextStep({ ...none, due: 40 }).title, /30/);
  assert.match(nextStep({ ...none, due: 3, weak: { topic: "Optics", accuracy: 40, attempts: 5 } }).title, /Optics/);
  assert.equal(nextStep({ ...none, todayAnswered: 19 }).why, "1 more question to reach today's target.");
  assert.equal(nextStep({ ...none, todayAnswered: 20 }).href, "/exams");
});
