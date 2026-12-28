import { addDays, group, sum, weekOf, type Analytics, type Row } from "./analytics.ts";
import type { Subject } from "./curriculum.ts";
import type { Count } from "./stats.ts";

export const SOURCES = { practice: "Practice", revision: "Revision", exam: "Exams", battle: "Boss battles", arena: "Arena matches" } as const;

export type Place = { topic: string; chapter: string; subject: string };
export const places = (tree: Subject[]) =>
  new Map<string, Place>(tree.flatMap((s) => s.chapters.flatMap((c) => c.topics.map((t) => [t.id, { topic: t.name, chapter: c.name, subject: `${s.level} · ${s.name}` }] as const))));

/** Every grouping the screen shows, from the same answer rows. */
export function breakdown(rows: Row[], tree: Subject[]) {
  const at = places(tree);
  const byTopic = group(rows, (r) => at.get(r.topic_id)?.topic);
  const rated = byTopic.filter((t) => t.checked >= 5);
  return {
    byTopic,
    bySubject: group(rows, (r) => at.get(r.topic_id)?.subject),
    byChapter: group(rows, (r) => at.get(r.topic_id)?.chapter),
    byDifficulty: ["easy", "medium", "hard"].map((d) => ({ name: d[0].toUpperCase() + d.slice(1), ...sum(rows.filter((r) => r.difficulty === d)) })).filter((d) => d.n),
    bySource: group(rows, (r) => SOURCES[r.source]),
    strong: rated.filter((t) => t.accuracy! >= 80).sort((a, b) => b.accuracy! - a.accuracy!),
    weak: rated.filter((t) => t.accuracy! < 60).sort((a, b) => a.accuracy! - b.accuracy!),
  };
}

/** Topics that come up most in board questions. */
export function boardTopics(counts: Count[], tree: Subject[]) {
  const at = places(tree);
  const found = new Map<string, { total: number; years: Set<number> }>();
  for (const c of counts) {
    if (!c.board) continue;
    const b = found.get(c.topic_id) ?? { total: 0, years: new Set<number>() };
    b.total += c.total;
    if (c.year) b.years.add(c.year);
    found.set(c.topic_id, b);
  }
  return [...found].sort((a, b) => b[1].total - a[1].total)
    .map(([id, b]) => ({ id, name: at.get(id)?.topic ?? "Topic", subject: at.get(id)?.subject ?? "", total: b.total, years: [...b.years].sort().slice(-4) }));
}

/** Whole weeks ending with this one, oldest first; days still to come are null. */
export function dayGrid(data: Analytics, count: number) {
  const first = addDays(weekOf(data.today), -7 * (count - 1));
  return Array.from({ length: count * 7 }, (_, i) => {
    const day = addDays(first, i);
    return day > data.today ? null : { day, ...sum(data.rows.filter((r) => r.day === day)) };
  });
}
