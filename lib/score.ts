// How the server scored a ranked or standard match, added up for the student. The server's numbers only.
export type Points = { result: "correct" | "wrong" | "skipped" | "timeout"; ms: number; seconds: number; base: number; bonus: number };

export function breakdown(list: Points[]) {
  const count = (r: Points["result"]) => list.filter((p) => p.result === r).length;
  const answered = list.filter((p) => p.result === "correct" || p.result === "wrong");
  const sum = (f: (p: Points) => number) => list.reduce((n, p) => n + f(p), 0);
  return {
    correct: count("correct"), wrong: count("wrong"), skipped: count("skipped"), timeout: count("timeout"),
    earned: sum((p) => Math.max(0, p.base)), lost: sum((p) => Math.min(0, p.base)), bonus: sum((p) => p.bonus),
    total: sum((p) => p.base + p.bonus),
    accuracy: answered.length ? Math.round((100 * count("correct")) / answered.length) : null,
    averageSeconds: answered.length ? Math.round(answered.reduce((n, p) => n + p.ms, 0) / answered.length / 100) / 10 : null,
  };
}
