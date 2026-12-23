export type Rev = { question_id: string; topic_id: string; difficulty: string; state: "learning" | "reviewing" | "mastered"; wrong: number; streak: number; due: string; today: string };

const addDays = (day: string, n: number) => new Date(Date.parse(day + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);

/** The numbers the Revise screen shows. Overdue questions count as today. */
export function summarize(rows: Rev[], days = 14) {
  const today = rows[0]?.today ?? "";
  const due = rows.filter((r) => r.due <= r.today);
  const upcoming = today
    ? Array.from({ length: days }, (_, i) => addDays(today, i)).map((day, i) => ({ day, count: i === 0 ? due.length : rows.filter((r) => r.due === day).length }))
    : [];
  return {
    due: due.length,
    week: upcoming.slice(0, 7).reduce((n, d) => n + d.count, 0),
    repeated: rows.filter((r) => r.wrong >= 2).length,
    hard: rows.filter((r) => r.difficulty === "hard").length,
    states: { learning: 0, reviewing: 0, mastered: 0, ...rows.reduce((a, r) => ({ ...a, [r.state]: (a[r.state] ?? 0) + 1 }), {} as Record<string, number>) },
    upcoming,
  };
}
