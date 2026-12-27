import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPayload, template } from "../lib/import.ts";

const path = { level: "SSC", subject: "Physics", paper: null, chapter: "Motion", topic: "Speed" };

test("a bare list takes the chosen topic", () => {
  const p = buildPayload('[{"question":"q"}]', path) as any;
  assert.equal(p.topic, "Speed");
  assert.equal(p.questions.length, 1);
});
test("code fences are removed", () => {
  const p = buildPayload("```json\n" + template(path) + "\n```", null) as any;
  assert.equal(p.chapter, "Motion");
});
test("an explicit path is kept", () => {
  const p = buildPayload('{"level":"HSC","subject":"Biology","chapter":"Cell","topic":"t","questions":[]}', path) as any;
  assert.equal(p.subject, "Biology");
});
test("bad JSON and missing topic are explained", () => {
  assert.throws(() => buildPayload("{", path), /not valid JSON/);
  assert.throws(() => buildPayload('{"questions":[]}', null), /Choose a topic/);
});

test("fixes one question by its position and keeps the rest", async () => {
  const { changeQuestions, draftOf, questionAt } = await import("../lib/import.ts");
  const payload = { level: "HSC", questions: [{ question: "a" }, { question: "b" }, { question: "c", answer: "b", options: ["x", "y"] }] };
  assert.equal(questionAt(payload, 1, 2)!.question, "b");
  const next = JSON.parse(changeQuestions(payload, [{ block: 1, q: 1, next: null }, { block: 1, q: 3, next: { question: "d" } }]));
  assert.deepEqual(next.questions.map((q: { question: string }) => q.question), ["b", "d"]);
  const d = draftOf(payload.questions[2]);
  assert.equal(d.correct, 1);
  assert.equal(d.options.length, 4);
});
