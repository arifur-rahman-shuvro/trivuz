export type Insights = {
  weak: { topic_id: string; topic: string; chapter: string; subject: string; attempts: number; accuracy: number }[];
  confidence: Partial<Record<"sure" | "unsure" | "guess", { total: number; correct: number }>>;
  reasons: Partial<Record<"unknown" | "misread" | "calculation" | "forgot", number>>;
  pace: { subject: string; answers: number; seconds: number }[];
};
