import { blank, type Draft } from "./form.ts";
import { looksLikeTable, tableQuestions } from "./csv.ts";

export type TopicPath = { level: string; subject: string; paper: number | null; chapter: string; topic: string };

/** The JSON shape shown to the admin, filled in with the chosen topic. */
export function template(path: TopicPath) {
  return JSON.stringify(
    {
      ...path,
      questions: [
        {
          question: "What is the SI unit of speed?",
          options: ["m", "m/s", "m/s^2", "kg"],
          answer: "B",
          explanation: "Speed is distance divided by time.",
          option_explanations: ["Unit of length", "Correct", "Unit of acceleration", "Unit of mass"],
          difficulty: "easy",
          board: "Dhaka",
          suggested_time_limit_seconds: 30,
          year: 2025,
          steps: ["Speed = distance ÷ time", "The unit is metre ÷ second"],
        },
        {
          stimulus: "A car covers $20\\,m$ in $4\\,s$.",
          group: "1",
          question: "Which statements are correct?",
          statements: ["Speed is $5\\,m/s$", "In 10 s it covers 50 m", "Speed is a vector"],
          options: ["i and ii", "i and iii", "ii and iii", "i, ii and iii"],
          answer: "A",
          difficulty: "medium",
        },
      ],
    },
    null,
    2,
  );
}

/** Accepts the full format, a bare list of questions, or an object without the topic path. */
export function buildPayload(text: string, path: TopicPath | null): unknown {
  const clean = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  if (!clean) throw new Error("Paste the questions first.");
  if (looksLikeTable(clean)) {
    if (!path) throw new Error("Choose a topic above before pasting a table.");
    return { ...path, questions: tableQuestions(clean) };
  }
  let data: unknown;
  try {
    data = JSON.parse(clean);
  } catch (e) {
    throw new Error("This is not valid JSON: " + (e as Error).message);
  }
  const fill = (block: unknown) => {
    if (!block || typeof block !== "object") throw new Error("The JSON must be an object or a list.");
    const b = block as Record<string, unknown>;
    if (b.level || b.subject || b.chapter) return b;
    if (!path) throw new Error("Choose a topic above, or include level, subject, chapter and topic.");
    return { ...path, ...b };
  };
  if (Array.isArray(data)) {
    const bare = data.every((x) => x && typeof x === "object" && "question" in x);
    return bare ? fill({ questions: data }) : data.map(fill);
  }
  return fill(data);
}

export type Preview = { question: string; stimulus: string; statements: string[]; options: string[]; answer: string };

/** The questions inside a payload, as a student would read them. The server still does the real checking. */
export function previewQuestions(payload: unknown): Preview[] {
  const blocks = (Array.isArray(payload) ? payload : [payload]) as Record<string, unknown>[];
  const text = (x: unknown) => (typeof x === "string" || typeof x === "number" ? String(x) : "");
  const list = (x: unknown) => (Array.isArray(x) ? x.map(text) : []);
  return blocks
    .flatMap((b) => (Array.isArray(b?.questions) ? (b.questions as Record<string, unknown>[]) : []))
    .map((q) => ({ question: text(q?.question), stimulus: text(q?.stimulus), statements: list(q?.statements), options: list(q?.options), answer: text(q?.answer).trim().toUpperCase() }));
}

export type Raw = Record<string, unknown>;
const text = (x: unknown) => (typeof x === "string" || typeof x === "number" ? String(x) : "");
const list = (x: unknown) => (Array.isArray(x) ? x.map(text) : []);

/** An imported question, however broken, as the editor's fields. */
export function draftOf(q: Raw): Draft {
  const why = list(q.option_explanations), options = list(q.options);
  while (options.length < 4) options.push("");
  return {
    ...blank(), stimulus: text(q.stimulus), question: text(q.question), statements: list(q.statements).join("\n"), options: options.map((o, i) => ({ text: o, why: why[i] ?? "" })),
    correct: text(q.answer).trim().length === 1 ? "ABCDEF".indexOf(text(q.answer).trim().toUpperCase()) : -1, explanation: text(q.explanation),
    steps: list(q.steps).join("\n"), difficulty: ["easy", "medium", "hard"].includes(text(q.difficulty)) ? text(q.difficulty) : "medium",
    seconds: text(q.suggested_time_limit_seconds), source: text(q.source), board: text(q.board), year: text(q.year),
  };
}

const blocksOf = (payload: unknown) => (Array.isArray(payload) ? payload : [payload]) as { questions?: Raw[] }[];

/** The question at the server's "block, q" position (both count from 1). */
export const questionAt = (payload: unknown, block: number, q: number): Raw | undefined => blocksOf(payload)[block - 1]?.questions?.[q - 1];

/** Replaces or removes questions by position and returns the new JSON text. */
export function changeQuestions(payload: unknown, changes: { block: number; q: number; next: Raw | null }[]) {
  const copy = JSON.parse(JSON.stringify(payload));
  // From the end, so removing one does not move the others.
  for (const c of [...changes].sort((a, b) => b.block - a.block || b.q - a.q)) {
    const questions = blocksOf(copy)[c.block - 1].questions!;
    if (c.next) questions[c.q - 1] = c.next;
    else questions.splice(c.q - 1, 1);
  }
  return JSON.stringify(copy, null, 2);
}
