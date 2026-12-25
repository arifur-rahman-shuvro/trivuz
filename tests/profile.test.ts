import { test } from "node:test";
import assert from "node:assert/strict";
import { examPlan, mySubjects, studyTime } from "../lib/profile.ts";

const all = [
  { id: "p", level: "SSC", group_name: "Science" },
  { id: "b", level: "SSC", group_name: null },
  { id: "a", level: "SSC", group_name: "Business Studies" },
  { id: "h", level: "HSC", group_name: "Science" },
];
const ids = (p: Parameters<typeof mySubjects>[1]) => mySubjects(all, p).map((s) => s.id).join();

test("subjects follow class and group unless picked", () => {
  assert.equal(ids({ level: "SSC", group_name: "Science", subject_ids: [] }), "p,b");
  assert.equal(ids({ level: "SSC", group_name: null, subject_ids: [] }), "p,b,a");
  assert.equal(ids({ level: "SSC", group_name: "Science", subject_ids: ["a"] }), "a");
  assert.equal(ids({ level: null, group_name: null, subject_ids: [] }), "p,b,a,h");
});
test("exam countdown", () => {
  assert.deepEqual(examPlan("2027-01-02", "2026-12-23", 95), { days: 10, perDay: 10 });
  assert.deepEqual(examPlan("2026-12-23", "2026-12-23", 5), { days: 0, perDay: 5 });
  assert.equal(examPlan("2026-12-01", "2026-12-23", 5), null);
  assert.equal(examPlan(null, "2026-12-23", 5), null);
  assert.equal(studyTime(3900), "1 h 5 min");
});

test("old curricula and unchosen optional subjects are left out", () => {
  const list = [
    { id: "a", level: "SSC", group_name: null },
    { id: "old", level: "SSC", group_name: null, archived: true },
    { id: "opt", level: "SSC", group_name: null, optional: true },
  ];
  const me = { level: "SSC" as const, group_name: null, subject_ids: [] as string[], optional_subject_id: null as string | null };
  assert.deepEqual(mySubjects(list, me).map((s) => s.id), ["a"]);
  assert.deepEqual(mySubjects(list, { ...me, optional_subject_id: "opt" }).map((s) => s.id), ["a", "opt"]);
});
