export type OfflineQuestion = {
  question_id: string; version_id: string; stimulus: string | null; stem: string; statements: string[]; options: string[]; correct: number;
  explanation: string | null; option_explanations: string[]; difficulty: string; topic: string; chapter: string; subject: string; bookmarked: boolean; due: boolean;
};
export type Pack = { user: string; at: string; questions: OfflineQuestion[]; answers: Record<string, number> };
export type Queued = { id: string; user: string; version_id: string; selected: number; seconds: number; at: string };

/** "all", "due", "saved" or a subject name. */
export const filterPack = (questions: OfflineQuestion[], filter: string) =>
  questions.filter((q) => filter === "all" || (filter === "due" ? q.due : filter === "saved" ? q.bookmarked : q.subject === filter));

/** Carry on where the student stopped. */
export function firstOpen(questions: OfflineQuestion[], answers: Record<string, number>) {
  const i = questions.findIndex((q) => answers[q.version_id] === undefined);
  return i < 0 ? 0 : i;
}

export const images = (questions: OfflineQuestion[]) =>
  [...new Set(JSON.stringify(questions).match(/(?<=!\[[^\]\n"]*\]\()https:\/\/[^\s)"\\]+(?=\))/g) ?? [])];
