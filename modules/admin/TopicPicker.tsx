"use client";
import { chapterLabel, type Subject } from "@/lib/curriculum";
import type { TopicPath } from "@/lib/import";

export function findPath(tree: Subject[], topicId: string): TopicPath | null {
  for (const s of tree.filter((x) => !x.archived))
    for (const c of s.chapters)
      for (const t of c.topics) if (t.id === topicId) return { level: s.level, subject: s.name, paper: c.paper, chapter: c.name, topic: t.name };
  return null;
}

export default function TopicPicker({ tree, value, onChange }: { tree: Subject[]; value: string; onChange: (id: string) => void }) {
  return (
    <select className="input" aria-label="Topic" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Choose a topic…</option>
      {tree.filter((s) => !s.archived).flatMap((s) => s.chapters.map((c) => (
        <optgroup key={c.id} label={`${s.level} · ${s.name} · ${chapterLabel(c)}`}>
          {c.topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </optgroup>
      )))}
    </select>
  );
}
