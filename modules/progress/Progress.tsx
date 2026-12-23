"use client";
import Link from "next/link";
import Shell from "@/shell/Shell";
import { chapterLabel } from "@/lib/curriculum";
import { stat, type Stat } from "@/lib/stats";
import { subjectTopics, useBank } from "@/lib/useBank";

function Meter({ label, s }: { label: string; s: Stat }) {
  return (
    <div className="py-1">
      <div className="flex justify-between gap-3"><span>{label}</span><span className="muted">{s.attempted}/{s.total} done{s.accuracy !== null && ` · ${s.accuracy}% correct`}</span></div>
      <div className="bar" role="progressbar" aria-label={`${label} completion`} aria-valuemin={0} aria-valuemax={s.total} aria-valuenow={s.attempted}><i style={{ width: `${s.total ? (100 * s.attempted) / s.total : 0}%` }} /></div>
    </div>
  );
}

function Progress() {
  const { data, error } = useBank();
  if (!data) return error ? <p className="error">{error}</p> : <p className="muted">Loading…</p>;
  const all = stat(data.counts, data.tree.flatMap(subjectTopics));
  return (
    <>
      <h1 className="text-2xl font-bold">Progress</h1>
      <section className="card"><Meter label="All subjects" s={all} /><p className="muted">Accuracy uses your latest answer to each question.</p></section>
      {!all.total && <Link href="/qbank" className="btn w-full">No questions yet</Link>}
      {data.tree.map((su) => (
        <section key={su.id} className="card">
          <div className="font-semibold"><Meter label={`${su.level} · ${su.name}`} s={stat(data.counts, subjectTopics(su))} /></div>
          <details>
            <summary className="cursor-pointer min-h-11 content-center muted">Chapters</summary>
            {su.chapters.map((c) => <Meter key={c.id} label={chapterLabel(c)} s={stat(data.counts, c.topics.map((t) => t.id))} />)}
          </details>
        </section>
      ))}
    </>
  );
}

export default function Page() {
  return <Shell><Progress /></Shell>;
}
