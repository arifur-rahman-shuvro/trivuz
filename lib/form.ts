/** The question editor's fields, and the item shape the server's parse_question accepts. */
export type Option = { text: string; why: string };
export type Draft = {
  stimulus: string; question: string; statements: string; options: Option[]; correct: number; explanation: string; steps: string;
  difficulty: string; seconds: string; source: string; board: string; year: string;
};

export const blank = (): Draft => ({
  stimulus: "", question: "", statements: "", options: [1, 2, 3, 4].map(() => ({ text: "", why: "" })), correct: -1,
  explanation: "", steps: "", difficulty: "medium", seconds: "", source: "", board: "", year: "",
});

const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);
const LETTERS = "ABCDEF";

export function toItem(d: Draft) {
  const why = d.options.map((o) => o.why.trim());
  return {
    stimulus: d.stimulus, question: d.question, statements: lines(d.statements), options: d.options.map((o) => o.text),
    answer: LETTERS[d.correct] ?? "", explanation: d.explanation, option_explanations: why.some(Boolean) ? why : [],
    difficulty: d.difficulty, source: d.source, board: d.board, year: d.year.trim(), steps: lines(d.steps),
    ...(d.seconds.trim() && { suggested_time_limit_seconds: Number(d.seconds) }),
  };
}

/** What still stops it from being saved, in words. The server checks again. */
export function problems(d: Draft) {
  const options = d.options.map((o) => o.text.trim());
  return [
    !d.question.trim() && "Write the question.",
    options.some((o) => !o) && "Fill every option, or remove the empty one.",
    new Set(options.filter(Boolean)).size < options.filter(Boolean).length && "Two options are the same.",
    (d.correct < 0 || d.correct >= options.length) && "Mark the right answer.",
    d.seconds.trim() && !(Number.isInteger(Number(d.seconds)) && Number(d.seconds) >= 10 && Number(d.seconds) <= 600) && "Solve time is 10 to 600 seconds.",
  ].filter(Boolean) as string[];
}

/** Moves or removes an option and keeps the right answer pointing at the same text. */
export function reorder(d: Draft, from: number, to: number | null): Draft {
  const options = [...d.options];
  const [moved] = options.splice(from, 1);
  if (to !== null) options.splice(to, 0, moved);
  const right = d.options[d.correct];
  return { ...d, options, correct: right ? options.indexOf(right) : -1 };
}
