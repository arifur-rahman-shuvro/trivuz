import { test } from "node:test";
import assert from "node:assert/strict";
import { aiPrompt } from "../lib/prompt.ts";

const tree = [
  { level: "HSC", name: "Physics", chapters: [{ name: "Vectors", paper: 1, topics: [{ name: "Dot product" }] }] },
  { level: "SSC", name: "Biology", chapters: [{ name: "Cells", paper: null, topics: [] }] },
];

test("lists only the chosen level's curriculum", () => {
  const p = aiPrompt("HSC", null, tree, "Skip board questions before 2020.");
  assert.match(p, /- Physics \| paper 1 \| Vectors \| topics: Dot product/);
  assert.doesNotMatch(p, /Biology \|/);
  assert.match(p, /Skip board questions before 2020\./);
});

test("a chosen topic replaces the catalogue", () => {
  const p = aiPrompt("SSC", { level: "SSC", subject: "Biology", paper: null, chapter: "Cells", topic: "Mitosis" }, tree);
  assert.match(p, /"topic": "Mitosis"/);
  assert.doesNotMatch(p, /CURRICULUM/);
  assert.doesNotMatch(p, /\nALSO\n/);
});
