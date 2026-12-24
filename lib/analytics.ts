export type Source = "practice" | "revision" | "exam" | "battle" | "arena";
export type Row = { day: string; topic_id: string; difficulty: string; source: Source; n: number; correct: number; checked: number; seconds: number };
export type Attempt = { id: string; at: string; name: string; total: number; correct: number; seconds: number };
export type Analytics = { today: string; rows: Row[]; attempts: Attempt[] };
export type Sum = { n: number; correct: number; checked: number; seconds: number; accuracy: number | null; pace: number | null };

/** Accuracy counts only answers whose result is known. */
export function sum(rows: Row[]): Sum {
  let n = 0, correct = 0, checked = 0, seconds = 0;
  for (const r of rows) { n += r.n; correct += r.correct; checked += r.checked; seconds += r.seconds; }
  return { n, correct, checked, seconds, accuracy: checked ? Math.round((100 * correct) / checked) : null, pace: n ? Math.round(seconds / n) : null };
}

export function group<T extends string>(rows: Row[], key: (r: Row) => T | undefined) {
  const map = new Map<T, Row[]>();
  for (const r of rows) {
    const k = key(r);
    if (k !== undefined) (map.get(k) ?? map.set(k, []).get(k)!).push(r);
  }
  return [...map].map(([name, list]) => ({ name, ...sum(list) }));
}

const DAY = 86400000;
export const addDays = (day: string, n: number) => new Date(Date.parse(day) + n * DAY).toISOString().slice(0, 10);
/** Monday of that week. */
export const weekOf = (day: string) => addDays(day, -((new Date(day).getUTCDay() + 6) % 7));

/** The last `count` weeks, oldest first, empty weeks included. */
export function weeks(rows: Row[], today: string, count: number) {
  return Array.from({ length: count }, (_, i) => {
    const start = addDays(weekOf(today), -7 * (count - 1 - i));
    const end = addDays(start, 7);
    return { start, ...sum(rows.filter((r) => r.day >= start && r.day < end)) };
  });
}

export function months(rows: Row[], today: string, count: number) {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(today.slice(0, 7) + "-01");
    d.setUTCMonth(d.getUTCMonth() - (count - 1 - i));
    const month = d.toISOString().slice(0, 7);
    return { month, ...sum(rows.filter((r) => r.day.startsWith(month))) };
  });
}

/** The last 30 days against the 30 before. */
export function compare(rows: Row[], today: string) {
  const from = addDays(today, -29), before = addDays(today, -59);
  return { now: sum(rows.filter((r) => r.day >= from)), then: sum(rows.filter((r) => r.day >= before && r.day < from)) };
}
