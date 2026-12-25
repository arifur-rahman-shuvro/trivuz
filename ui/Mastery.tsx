"use client";
import Link from "next/link";
import { chapterLabel, type Subject } from "@/lib/curriculum";
import { subjectTopics } from "@/lib/useBank";
import { stat, type Count } from "@/lib/stats";
import { mastery } from "@/lib/xp";

/** How much of each subject, and of each chapter inside it, has reached the Mastered step. */
export default function Mastery({ subjects, counts }: { subjects: Subject[]; counts: Count[] }) {
  const step = (ids: string[]) => { const s = stat(counts, ids); return { total: s.total, step: mastery(s.total, s.attempted, s.attempted - s.incorrect), correct: s.attempted - s.incorrect }; };
  const shown = subjects.filter((s) => stat(counts, subjectTopics(s)).total);
  if (!shown.length) return null;
  return (
    <section className="card">
      <div className="flex justify-between gap-3"><h2 className="font-semibold">Mastery</h2><Link href="/rewards?tab=Skills" className="muted underline">By topic</Link></div>
      {shown.map((s) => {
        const chapters = s.chapters.map((c) => ({ c, ...step(c.topics.map((t) => t.id)) })).filter((x) => x.total);
        const all = stat(counts, subjectTopics(s));
        const percent = Math.round((100 * (all.attempted - all.incorrect)) / all.total);
        return (
          <details key={s.id}>
            <summary className="cursor-pointer py-2">
              <span className="inline-block w-[calc(100%-1.5rem)] align-middle">
                <span className="flex justify-between gap-2"><span>{s.level} · {s.name}</span><span className="muted">{chapters.filter((x) => x.step === 4).length}/{chapters.length} chapters</span></span>
                <span className="bar block" role="progressbar" aria-label={`${s.name} mastery`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><i style={{ width: `${percent}%` }} /></span>
              </span>
            </summary>
            <div className="pl-5">
              {chapters.map((x) => (
                <div key={x.c.id} className="flex justify-between gap-2 py-1 text-sm"><span>{chapterLabel(x.c)}</span><span className="muted whitespace-nowrap">{x.correct}/{x.total} right</span></div>
              ))}
            </div>
          </details>
        );
      })}
    </section>
  );
}
