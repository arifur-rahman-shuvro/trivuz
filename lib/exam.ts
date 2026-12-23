export const KINDS = { board: "Board exam simulation", previous: "Previous board paper", model: "Model test", subject: "Subject mock", chapter: "Chapter mock", topic: "Topic mock", syllabus: "Full syllabus mock", weekly: "Weekly test", monthly: "Monthly test", custom: "Custom test" } as const;

export type Exam = { id: string; title: string; kind: keyof typeof KINDS; level: string; duration_min: number; question_count: number; total_marks: number; negative: number; attempt_limit: number | null; opens_at: string | null; closes_at: string | null; release_at: string | null; status: string };
export type Attempt = { id: string; exam_id: string; title: string; created_at: string; finished: boolean; released: boolean; total: number; correct: number | null; wrong: number | null; unanswered: number; score: number | null; total_marks: number; seconds: number };

export function windowState(e: Pick<Exam, "opens_at" | "closes_at">, now = Date.now()): "upcoming" | "open" | "closed" {
  if (e.opens_at && Date.parse(e.opens_at) > now) return "upcoming";
  if (e.closes_at && Date.parse(e.closes_at) <= now) return "closed";
  return "open";
}

/** Same formula as the database: each correct answer earns an equal share; each wrong one loses the negative mark. */
export const marks = (correct: number, wrong: number, total: number, totalMarks: number, negative: number) =>
  Math.round(((correct * totalMarks) / total - wrong * negative) * 100) / 100;

export const percent = (a: Pick<Attempt, "score" | "total_marks">) => (a.score === null ? null : Math.round((100 * a.score) / a.total_marks));
