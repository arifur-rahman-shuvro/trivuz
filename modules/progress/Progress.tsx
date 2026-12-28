"use client";
import Icon from "@/ui/Icon";
import Skeleton from "@/ui/Skeleton";
import Link from "next/link";
import { useEffect, useState } from "react";
import Analysis from "./Analysis";
import BrightProgress from "./bright/Progress";
import { useTheme } from "@/lib/useTheme";
import Habits from "@/ui/Habits";
import DateCounts from "@/ui/DateCounts";
import { rpc } from "@/lib/supabase";
import Shell from "@/shell/Shell";
import { chapterLabel } from "@/lib/curriculum";
import { ENOUGH, stat, standing, type Stat } from "@/lib/stats";
import { subjectTopics, useBank } from "@/lib/useBank";

const TONE = { "Needs work": "badge-live", Building: "", Strong: "badge-ok" } as Record<string, string>;

function Meter({ label, s }: { label: string; s: Stat }) {
  return (
    <div className="py-1">
      <div className="flex justify-between gap-3"><span>{s.total > 0 && s.attempted === s.total && <><Icon name="check" label="All covered" /> </>}{label}</span><span className="muted">{s.attempted}/{s.total} done</span></div>
      <div className="bar" role="progressbar" aria-label={`${label} completion`} aria-valuemin={0} aria-valuemax={s.total} aria-valuenow={s.attempted}><i style={{ width: `${s.total ? (100 * s.attempted) / s.total : 0}%` }} /></div>
      {s.attempted > 0 && (
        <div className="flex justify-between gap-3 pt-1 font-normal">
          <span className="muted">{s.attempted - s.incorrect} of {s.attempted} right ({s.accuracy}%)</span>
          <span className={`badge ${TONE[standing(s)] ?? ""}`}>{standing(s)}</span>
        </div>
      )}
    </div>
  );
}

type Level = { difficulty: string; answered: number; correct: number; avg_seconds: number };

function ByDifficulty() {
  const [rows, setRows] = useState<Level[]>([]);
  const [error, setError] = useState("");
  useEffect(() => { rpc<Level[]>("my_difficulty_stats").then(setRows, (e) => setError(e.message)); }, []);
  if (error) return <p className="error">{error}</p>;
  if (!rows.length) return null;
  return (
    <section className="card">
      <h2 className="font-semibold">By difficulty</h2>
      {["easy", "medium", "hard"].map((d) => rows.find((r) => r.difficulty === d)).filter((r) => r !== undefined).map((r) => (
        <div key={r.difficulty} className="flex justify-between gap-3 py-1">
          <span className="capitalize">{r.difficulty}</span>
          <span className="muted">{Math.round((100 * r.correct) / r.answered)}% correct · {r.answered} answered{r.avg_seconds > 0 && ` · ${r.avg_seconds}s each`}</span>
        </div>
      ))}
    </section>
  );
}

function Progress() {
  const { data, error } = useBank();
  const [tab, setTab] = useState<"overview" | "analysis">("overview");
  if (!data) return error ? <p className="error">{error}</p> : <Skeleton />;
  const all = stat(data.counts, data.tree.flatMap(subjectTopics));
  const chapters = data.tree.flatMap((s) => s.chapters).map((c) => stat(data.counts, c.topics.map((t) => t.id))).filter((s) => s.total > 0);
  return (
    <>
      <h1 className="wide-main text-2xl font-bold">Progress</h1>
      <Link href="/history" className="card block font-semibold">Test history →</Link>
      <div className="flex gap-2" role="tablist">
        {(["overview", "analysis"] as const).map((t) => <button key={t} role="tab" aria-selected={tab === t} className={`btn flex-1 capitalize ${tab === t ? "chip-on" : ""}`} onClick={() => setTab(t)}>{t}</button>)}
      </div>
      {tab === "analysis" ? <Analysis tree={data.tree} counts={data.counts} /> : <div className="split"><div className="col">
      <section className="card"><Meter label="All subjects" s={all} /><p className="muted">The bar is how much you have covered. The label is how well you know it, from your latest answer to each question; it needs at least {ENOUGH} answers and stays cautious until there are more.</p><p className="muted">✓ Chapters completed: {chapters.filter((s) => s.attempted === s.total).length} of {chapters.length}</p></section>
      {!all.total && <Link href="/practice" className="btn w-full">No questions yet</Link>}
      <DateCounts />
      <ByDifficulty />
      <Habits />
      </div><div className="col">
      {data.tree.map((su) => (
        <section key={su.id} className="card">
          <div className="font-semibold"><Meter label={`${su.level} · ${su.name}`} s={stat(data.counts, subjectTopics(su))} /></div>
          <details>
            <summary className="cursor-pointer min-h-11 content-center muted">Chapters</summary>
            {su.chapters.map((c) => (
              <div key={c.id}>
                <Meter label={chapterLabel(c)} s={stat(data.counts, c.topics.map((t) => t.id))} />
                <div className="pl-4 muted">{c.topics.map((t) => <Meter key={t.id} label={t.name} s={stat(data.counts, [t.id])} />)}</div>
              </div>
            ))}
          </details>
        </section>
      ))}
      </div></div>}
    </>
  );
}

// The illustrated screen is the light theme; dark themes keep their own look.
function Themed() {
  const theme = useTheme();
  if (!theme) return <Skeleton />;
  return theme === "light" ? <BrightProgress /> : <Progress />;
}

export default function Page() {
  return <Shell><Themed /></Shell>;
}
