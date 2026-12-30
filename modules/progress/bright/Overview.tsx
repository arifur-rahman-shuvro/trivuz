"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { sum, type Analytics, type Attempt } from "@/lib/analytics";
import { dayGrid } from "@/lib/progress";
import { studyTime } from "@/lib/profile";
import { stat, standing, ENOUGH, type Count } from "@/lib/stats";
import { subjectTopics } from "@/lib/useBank";
import type { Insights } from "@/lib/insights";
import type { Subject } from "@/lib/curriculum";
import { Art, Bar, Card, Ico, Ring } from "./parts";

export type Level = { difficulty: string; answered: number; correct: number; avg_seconds: number };
export const longDay = (d: string) => new Date(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function Latest({ a }: { a?: Attempt }) {
  return (
    <Card title="Test History" icon="calendar" href="/history" className="pg-tall">
      <Art src="/progress/clipboard-clock.webp" className="pg-side" />
      <div className="pg-clear">
        {a ? <><p className="pg-big">{a.correct}/{a.total}</p><p className="pg-sub">Latest: {a.name}<br />{new Date(a.at).toLocaleDateString("en-GB")} · {Math.round(a.seconds / 60)} min</p></> : <p className="pg-sub">Finish a test and it shows here.</p>}
        <Link href="/history" className="pg-btn">View Details ›</Link>
      </div>
    </Card>
  );
}

// Outside the component, so it runs once and not on every tap.
const latest = (el: HTMLDivElement | null) => { if (el) el.scrollLeft = el.scrollWidth; };

function ByDate({ data }: { data: Analytics }) {
  const [picked, setPicked] = useState("");
  const [all, setAll] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  // Arriving from the Home calendar.
  useEffect(() => { if (location.hash === "#dates") box.current?.scrollIntoView(); }, []);
  const grid = dayGrid(data, 14);
  const busiest = Math.max(1, ...grid.map((d) => d?.n ?? 0));
  const dates = [...new Set(data.rows.map((r) => r.day))].sort().reverse();
  const chosen = grid.find((d) => d?.day === picked);
  return (
    <div ref={box} id="dates" className="pg-anchor">
      <Card title="Questions by date" icon="chart">
        <Art src="/progress/calendar-clock.webp" className="pg-corner" />
        {/* Big enough to tap, so a phone scrolls it sideways, opening on the latest weeks. */}
        <div className="pg-scroll pg-short" ref={latest} role="group" aria-label="Questions on each day, last 14 weeks">
        <div className="pg-grid">
          {grid.map((d, i) => d
            ? <button key={d.day} type="button" data-l={d.n ? Math.ceil((3 * d.n) / busiest) : 0} aria-pressed={picked === d.day} aria-label={`${longDay(d.day)}: ${d.n} questions`} onClick={() => setPicked(d.day)} />
            : <span key={i} />)}
        </div>
        </div>
        <p className="pg-note" aria-live="polite">{chosen ? `${longDay(chosen.day)}: ${chosen.n} questions` : "Last 14 weeks. Tap a square."}</p>
        {!dates.length && <p className="pg-sub">No questions solved yet.</p>}
        <ul className="pg-list">
          {dates.slice(0, all ? undefined : 5).map((d) => {
            const s = sum(data.rows.filter((r) => r.day === d));
            return <li key={d}><span>{d === data.today ? "Today" : longDay(d)}<small>{studyTime(s.seconds)}{s.accuracy !== null && ` · ${s.accuracy}% correct`}</small></span><b>{s.n} {s.n === 1 ? "question" : "questions"}</b></li>;
          })}
        </ul>
        {dates.length > 5 && <button type="button" className="pg-btn pg-wide" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Show less" : `Show all ${dates.length} days`}</button>}
      </Card>
    </div>
  );
}

function Difficulty({ rows }: { rows: Level[] }) {
  const shown = ["easy", "medium", "hard"].flatMap((d) => rows.filter((r) => r.difficulty === d));
  const [picked, setPicked] = useState("");
  const one = shown.find((r) => r.difficulty === picked);
  return (
    <Card title="By Difficulty" icon="chart">
      {!shown.length && <p className="pg-sub">Answer some questions to see this.</p>}
      <div className="pg-pillars">
        {shown.map((r) => {
          const pct = Math.round((100 * r.correct) / r.answered);
          return (
            <button key={r.difficulty} type="button" data-d={r.difficulty} aria-pressed={picked === r.difficulty} onClick={() => setPicked(r.difficulty)}>
              <em>{pct}%</em>
              <span className="pg-stage"><i style={{ height: `${28 + pct * 0.6}px` }}><Ico name="star" size={15} /></i></span>
              <b>{r.difficulty}</b>
            </button>
          );
        })}
      </div>
      {shown.length > 0 && <p className="pg-note" aria-live="polite">{one ? `${one.correct} of ${one.answered} right${one.avg_seconds > 0 ? ` · ${one.avg_seconds}s each` : ""}` : "Percent correct. Tap a pillar."}</p>}
    </Card>
  );
}

function Time({ pace, average }: { pace: Insights["pace"]; average: number | null }) {
  const slow = (average ?? 0) > 60;
  return (
    <Card title="Time per Question" icon="clock">
      <div className="pg-split">
        <Art src="/progress/stopwatch-speed.webp" className="pg-watch" />
        <p className="pg-center"><b className="pg-huge">{average ?? "–"}{average !== null && "s"}</b><small>Average time</small></p>
      </div>
      {average !== null && (
        <div className="pg-tip">
          <img src="/progress/light-bulb.webp" alt="" aria-hidden="true" />
          <p><b>{slow ? "Answer faster!" : "Good pace!"}</b>{slow ? "Try to stay under 1 minute a question." : "You answer within a minute. Keep accuracy high."}</p>
        </div>
      )}
      {pace.length > 0 && <ul className="pg-list">{pace.map((p) => <li key={p.subject}><span>{p.subject}</span><b className={p.seconds > 60 ? "pg-bad" : ""}>{p.seconds}s{p.seconds > 60 && " · slow"}</b></li>)}</ul>}
    </Card>
  );
}

const SURE = [["sure", "Sure"], ["unsure", "Unsure"], ["guess", "Guess"]] as const;
const WHY = [["unknown", "Did not know"], ["misread", "Misread"], ["calculation", "Calculation"], ["forgot", "Forgot"]] as const;

/** How confidence matches results, and why mistakes happen. A handful of answers would mislead, so sure needs five. */
function Habits({ d }: { d: Insights }) {
  const sure = SURE.filter(([k]) => (d.confidence[k]?.total ?? 0) >= 5);
  const why = WHY.filter(([k]) => d.reasons[k]);
  const most = Math.max(1, ...why.map(([k]) => d.reasons[k]!));
  return (
    <>
      {sure.length > 0 && (
        <Card title="How sure you felt" icon="target">
          {sure.map(([k, l]) => {
            const c = d.confidence[k]!, pct = Math.round((100 * c.correct) / c.total);
            return <div key={k} className="pg-row"><span><span>{l}</span><small>{pct}% right of {c.total}</small></span><Bar value={pct} label={l} /></div>;
          })}
        </Card>
      )}
      {why.length > 0 && (
        <Card title="Why answers went wrong" icon="warn">
          {why.map(([k, l]) => <div key={k} className="pg-row"><span><span>{l}</span><small>{d.reasons[k]}</small></span><Bar value={(100 * d.reasons[k]!) / most} label={l} /></div>)}
        </Card>
      )}
    </>
  );
}

export default function Overview({ data, tree, counts, levels, insights }: { data: Analytics; tree: Subject[]; counts: Count[]; levels: Level[]; insights: Insights | null }) {
  const all = stat(counts, tree.flatMap(subjectTopics));
  const total = sum(data.rows);
  const chapters = tree.flatMap((s) => s.chapters).map((c) => stat(counts, c.topics.map((t) => t.id))).filter((s) => s.total > 0);
  const tone = standing(all);
  return (
    <div className="pg-cols">
      <Card className="pg-summary">
        <Art src="/practice/trophy.webp" className="pg-cup" />
        <Ring value={total.accuracy} label="Overall" />
        <dl className="pg-tiles">
          <div><dt>Solved</dt><dd>{total.n}</dd></div>
          <div><dt>Study time</dt><dd>{studyTime(total.seconds)}</dd></div>
          <div><dt>Avg. speed</dt><dd>{total.pace === null ? "–" : `${total.pace}s/Q`}</dd></div>
        </dl>
      </Card>
      <Latest a={data.attempts[0]} />
      <Card title="All Subjects" icon="books" href="/progress/subjects" more="Open">
        <Link href="/progress/subjects" className="pg-press">
          <p className="pg-between"><span><b className="pg-big">{all.attempted}/{all.total}</b> done</span>{all.attempted > 0 && <span className="pg-pill" data-t={tone}>{tone}</span>}</p>
          <Bar value={all.total ? (100 * all.attempted) / all.total : 0} label="All subjects completion" />
          <p className="pg-sub">✓ Chapters completed: {chapters.filter((s) => s.attempted === s.total).length} of {chapters.length}</p>
        </Link>
        <details className="pg-how"><summary>How is this judged?</summary><p>The bar is how much you have covered. The label is how well you know it, from your latest answer to each question; it needs at least {ENOUGH} answers and stays cautious until there are more.</p></details>
        {!all.total && <Link href="/practice" className="pg-btn pg-wide">No questions yet</Link>}
      </Card>
      <ByDate data={data} />
      <Time pace={insights?.pace ?? []} average={total.pace} />
      <Difficulty rows={levels} />
      {insights && <Habits d={insights} />}
    </div>
  );
}
