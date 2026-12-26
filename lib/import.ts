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
