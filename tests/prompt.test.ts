import { test } from "node:test";
import assert from "node:assert/strict";
import { aiPrompt } from "../lib/prompt.ts";

const tree = [
  { level: "HSC", name: "Physics", chapters: [{ name: "Vectors", paper: 1, topics: [{ name: "Dot product" }] }] },
  { level: "SSC", name: "Biology", chapters: [{ name: "Cells", paper: null, topics: [] }] },
];

const context = (overrides = {}) => ({
  exam: "",
  subject: "",
  paper: "",
  chapter: "",
  topic: "",
  ...overrides,
});

test("filters the curriculum catalogue to the selected exam and includes extra instructions", () => {
  const p = aiPrompt(
    context({ exam: "HSC" }),
    tree,
    "Skip board questions before 2020.",
  );

  assert.match(p, /- Physics \| paper 1 \| Vectors \| topics: Dot product/);
  assert.doesNotMatch(p, /Biology \|/);
  assert.match(p, /Skip board questions before 2020\./);
});

test("preserves explicitly supplied context and uses the selected topic in the example", () => {
  const p = aiPrompt(
    context({
      exam: "SSC",
      subject: "Biology",
      chapter: "Cells",
      topic: "Mitosis",
    }),
    tree,
  );

  assert.match(p, /EXAM: SSC/);
  assert.match(p, /SUBJECT: Biology/);
  assert.match(p, /CHAPTER: Cells/);
  assert.match(p, /TOPIC: Mitosis/);
  assert.match(p, /"topic": "Mitosis"/);
  assert.match(p, /- Biology \| Cells \| topics: \(none yet\)/);
  assert.doesNotMatch(p, /- Physics \|/);
});

test("leaves blank context fields for evidence-based classification", () => {
  const p = aiPrompt(context(), tree);

  assert.match(p, /EXAM: Determine from the uploaded resources/);
  assert.match(p, /SUBJECT: Determine from the uploaded resources/);
  assert.match(p, /TOPIC: BLANK — identify automatically/);
  assert.match(p, /Existing curriculum catalogue for SSC and HSC/);
  assert.match(p, /exactly TWO actual downloadable files/);
  assert.match(p, /TRIVUZ-Questions\.json/);
  assert.match(p, /TRIVUZ-Assets\.zip/);
  assert.match(p, /"assets": \[\]/);
  assert.match(p, /normal chat reply/);
  assert.match(p, /EVERY successfully extracted question/);
  assert.match(p, /There is NO 50-question batch limit/);
  assert.match(p, /at most 500 questions, 300 pictures/);
  assert.doesNotMatch(p, /exactly ONE actual downloadable file/);
  assert.doesNotMatch(p, /wait for the user to say/);
  assert.match(p, /- Physics \| paper 1/);
  assert.match(p, /- Biology \| Cells/);
});
