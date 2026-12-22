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
