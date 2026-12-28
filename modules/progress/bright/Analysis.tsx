"use client";
import Link from "next/link";
import { useState } from "react";
import { addDays, compare, months, sum, weekOf, weeks, type Analytics, type Sum } from "@/lib/analytics";
import { boardTopics, breakdown, dayGrid } from "@/lib/progress";
import { studyTime, mySubjects, type Profile } from "@/lib/profile";
import { stat, type Count } from "@/lib/stats";
import { mastery, MASTERY } from "@/lib/xp";
import type { Subject } from "@/lib/curriculum";
import { Art, Bar, Card, Ico, Ring, Segments, Trend, type Point } from "./parts";
import { longDay } from "./Overview";

export type Due = { due: string; today: string; state: string };
export type Named = Sum & { name: string };

export const detail = (s: Sum) => (s.n ? `${s.accuracy === null ? "–" : s.accuracy + "%"} · ${s.n} answered${s.pace ? ` · ${s.pace}s each` : ""}` : "no answers");
const point = (label: string, s: Sum): Point => ({ label, value: s.accuracy, n: s.n, detail: detail(s) });

export function Rows({ rows, limit, empty }: { rows: Named[]; limit?: number; empty?: string }) {
  if (!rows.length) return <p className="pg-sub">{empty ?? "Nothing here yet."}</p>;
  return <>{rows.slice(0, limit).map((r) => <div key={r.name} className="pg-row"><span><span>{r.name}</span><small>{detail(r)}</small></span><Bar value={r.accuracy ?? 0} label={r.name} /></div>)}</>;
}

/** Days in a row with at least one answer; today not yet studied does not break it. */
function streakOf(data: Analytics) {
  const days = new Set(data.rows.map((r) => r.day));
  let d = days.has(data.today) ? data.today : addDays(data.today, -1), n = 0;
  while (days.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

function Activity({ data }: { data: Analytics }) {
  const [span, setSpan] = useState(14);
  const [picked, setPicked] = useState("");
  const grid = dayGrid(data, span);
  const busiest = Math.max(1, ...grid.map((d) => d?.n ?? 0));
  const chosen = grid.find((d) => d?.day === picked);
  return (
    <Card title="Daily Activity" icon="calendar">
      <Segments label="Weeks shown" options={[[14, "14 weeks"], [26, "26 weeks"]] as const} value={span} onChange={setSpan} />
      <div className="pg-activity">
        <div className="pg-grid" style={{ ["--cols" as string]: span }}>
          {grid.map((d, i) => d
            ? <button key={d.day} type="button" data-l={d.n ? Math.ceil((3 * d.n) / busiest) : 0} aria-pressed={picked === d.day} aria-label={`${longDay(d.day)}: ${d.n} answers`} onClick={() => setPicked(d.day)} />
            : <span key={i} />)}
        </div>
        <p className="pg-streak"><span><Ico name="flame" size={24} /></span><b>{streakOf(data)}</b><small>Days streak</small></p>
      </div>
      <p className="pg-note" aria-live="polite">{chosen ? `${longDay(chosen.day)}: ${chosen.n} answers` : "Darker means more answers. Tap a square."}</p>
    </Card>
  );
}

function Weekly({ data }: { data: Analytics }) {
  const [view, setView] = useState<"days" | "weeks">("days");
  const name = (d: string) => new Date(d).toLocaleDateString("en", { weekday: "short", timeZone: "UTC" });
  const points = view === "days"
    ? Array.from({ length: 7 }, (_, i) => addDays(data.today, i - 6)).map((d) => point(name(d), sum(data.rows.filter((r) => r.day === d))))
    : weeks(data.rows, data.today, 8).map((w) => point(`${Number(w.start.slice(8))}/${Number(w.start.slice(5, 7))}`, w));
  return (
    <Card title="Weekly Progress" icon="chart">
      <Segments label="Weekly view" options={[["days", "7 days"], ["weeks", "8 weeks"]] as const} value={view} onChange={setView} />
      <Trend key={view} kind={view === "days" ? "line" : "bars"} points={points} />
    </Card>
  );
}

function Monthly({ data }: { data: Analytics }) {
  const [span, setSpan] = useState(6);
  return (
    <Card title="Monthly Progress" icon="chart">
      <Segments label="Months shown" options={[[3, "3 months"], [6, "6 months"], [12, "12 months"]] as const} value={span} onChange={setSpan} />
      <Trend key={span} kind="bars" points={months(data.rows, data.today, span).map((m) => point(new Date(m.month + "-01").toLocaleString("en", { month: span > 6 ? "narrow" : "short", timeZone: "UTC" }) + (span > 6 ? m.month.slice(5) : ""), m))} />
    </Card>
  );
}

function Radar({ points }: { points: { name: string; value: number }[] }) {
  const at = (i: number, r: number) => {
    const a = (2 * Math.PI * i) / points.length - Math.PI / 2;
    return [150 + r * Math.cos(a), 110 + r * Math.sin(a)];
  };
  const ring = (r: number) => points.map((_, i) => at(i, r).join(",")).join(" ");
  return (
    <svg viewBox="0 0 300 220" className="pg-radar" role="img" aria-label={points.map((p) => `${p.name} ${p.value}%`).join(", ")}>
      {[25, 50, 75].map((r) => <polygon key={r} points={ring(r)} fill="none" stroke="var(--pg-track)" />)}
      <polygon points={points.map((p, i) => at(i, (75 * p.value) / 100).join(",")).join(" ")} fill="var(--pg-violet)" fillOpacity="0.22" stroke="var(--pg-violet)" strokeWidth="2" />
      {points.map((p, i) => { const [x, y] = at(i, 92); return <text key={p.name} x={x} y={y} textAnchor="middle" fontSize="10" fill="currentColor">{p.name.split(" · ").at(-1)!.slice(0, 12)} {p.value}%</text>; })}
    </svg>
  );
}

const DONUT = ["#2f6bf5", "#7a3cf0", "#12b5a6", "#f5a524", "#e8508b", "#8fa4d8"];

function Subjects({ rows }: { rows: Named[] }) {
  const [picked, setPicked] = useState(0);
  const total = rows.reduce((s, r) => s + r.n, 0);
  const sorted = [...rows].sort((a, b) => b.n - a.n);
  const shown = sorted.length > 6 ? [...sorted.slice(0, 5), { name: "Others", n: sorted.slice(5).reduce((s, r) => s + r.n, 0), accuracy: null, correct: 0, checked: 0, seconds: 0, pace: null }] : sorted;
  const one = shown[Math.min(picked, shown.length - 1)];
  let from = 0;
  return (
    <Card title="By Subject" icon="books" href="/progress/subjects">
      <Art src="/progress/books-stack.webp" className="pg-corner" />
      <div className="pg-split">
        <svg viewBox="0 0 100 100" className="pg-donut" role="img" aria-label="Share of your answers by subject">
          {shown.map((r, i) => { const len = (100 * r.n) / total, el = <circle key={r.name} cx="50" cy="50" r="38" fill="none" stroke={DONUT[i]} strokeWidth={r === one ? 18 : 14} pathLength="100" strokeDasharray={`${len} ${100 - len}`} strokeDashoffset={-from} transform="rotate(-90 50 50)" onClick={() => setPicked(i)} />; from += len; return el; })}
          <text x="50" y="55" textAnchor="middle" fontSize="15" fontWeight="800" fill="currentColor">{Math.round((100 * one.n) / total)}%</text>
        </svg>
        <div className="pg-legend">
          {shown.map((r, i) => <button key={r.name} type="button" aria-pressed={r === one} onClick={() => setPicked(i)}><i style={{ background: DONUT[i] }} />{r.name}<b>{Math.round((100 * r.n) / total)}%</b></button>)}
        </div>
      </div>
      <p className="pg-note" aria-live="polite">{one.name}: {one.name === "Others" ? `${one.n} answered` : detail(one)}. The ring shows each subject’s share of your answers.</p>
    </Card>
  );
}

function Attempts({ list }: { list: Analytics["attempts"] }) {
  const [all, setAll] = useState(false);
  return (
    <Card title="Recent Attempts" icon="clock" href="/history">
      {list.slice(0, all ? undefined : 3).map((a, i) => {
        const pct = Math.round((100 * a.correct) / a.total);
        const same = list.slice(i + 1).find((x) => x.name === a.name);
        const d = same ? pct - Math.round((100 * same.correct) / same.total) : null;
        return (
          <Link key={a.id} href="/history" className="pg-row pg-press">
            <span><span>{a.name}<small>{new Date(a.at).toLocaleDateString("en-GB")} · {Math.round(a.seconds / 60)} min</small></span><b>{a.correct}/{a.total}{!!d && <em className={d > 0 ? "pg-good" : "pg-bad"}> {d > 0 ? "▲" : "▼"}{Math.abs(d)}</em>}</b></span>
            <Bar value={pct} label={`${a.name} score`} />
          </Link>
        );
      })}
      {list.length > 3 && <button type="button" className="pg-btn pg-wide" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Show less" : `Show ${list.length - 3} more`}</button>}
    </Card>
  );
}

function KnowledgeMap({ tree, counts, me }: { tree: Subject[]; counts: Count[]; me: Profile }) {
  const [picked, setPicked] = useState<{ id: string; text: string } | null>(null);
  return (
    <div id="map" className="pg-anchor">
      <Card title="Knowledge Map" icon="map">
        {mySubjects(tree, me).map((s) => (
          <div key={s.id} className="pg-mapgroup">
            <p className="pg-sub">{s.level} · {s.name}</p>
            <div className="pg-map">
              {s.chapters.flatMap((c) => c.topics).map((t) => {
                const x = stat(counts, [t.id]);
                if (!x.total) return null;
                const step = mastery(x.total, x.attempted, x.attempted - x.incorrect);
                return <button key={t.id} type="button" data-l={step} aria-pressed={picked?.id === t.id} aria-label={`${t.name}: ${MASTERY[step]}`} onClick={() => setPicked({ id: t.id, text: `${t.name}: ${MASTERY[step]} · ${x.attempted}/${x.total} done` })} />;
              })}
            </div>
          </div>
        ))}
        <ul className="pg-key">{MASTERY.map((m, i) => <li key={m}><i data-l={i} />{m}</li>)}</ul>
        <p className="pg-note" aria-live="polite">{picked?.text ?? "One square per topic; darker is better known. Tap one."}</p>
        {picked && <Link href="/practice" className="pg-btn">Practice ›</Link>}
      </Card>
    </div>
  );
}

export default function Analysis({ data, tree, counts, revision, skipped, me }: { data: Analytics; tree: Subject[]; counts: Count[]; revision: Due[]; skipped: number | null; me: Profile }) {
  const total = sum(data.rows);
  const change = compare(data.rows, data.today);
  const delta = change.now.accuracy !== null && change.then.accuracy !== null ? change.now.accuracy - change.then.accuracy : null;
  const b = breakdown(data.rows, tree);
  const boards = boardTopics(counts, tree);
  const open = revision.filter((r) => r.state !== "mastered");
  const overdue = open.filter((r) => r.due < r.today).length;
  const dueNow = open.filter((r) => r.due === r.today).length;
  const soon = open.filter((r) => r.due > r.today && r.due <= addDays(r.today, 7)).length;
  const radar = b.bySubject.filter((s) => s.accuracy !== null).slice(0, 8).map((s) => ({ name: s.name, value: s.accuracy! }));
  const parts = [["Correct", total.correct, "#16a97a"], ["Incorrect", total.checked - total.correct, "#e0476a"], ...(skipped === null ? [] : [["Skipped", skipped, "#f0a020"]])] as [string, number, string][];
  const whole = parts.reduce((s, p) => s + p[1], 0);
  const has = data.rows.length > 0;

  return (
    <div className="pg-cols">
      <Card title="Overall" icon="pie">
        <div className="pg-split">
          <Ring value={total.accuracy} label="Accuracy" />
          <dl className="pg-stats">
            <div><dt>Solved</dt><dd>{total.n}</dd></div>
            <div><dt>Study time</dt><dd>{studyTime(total.seconds)}</dd></div>
            <div><dt>Avg. speed</dt><dd>{total.pace === null ? "–" : `${total.pace}s`}</dd></div>
          </dl>
        </div>
        {delta !== null && <p className={`pg-note ${delta >= 0 ? "pg-good" : "pg-bad"}`}>{delta >= 0 ? "▲" : "▼"} {Math.abs(delta)} points against the 30 days before</p>}
        {!has && <><p className="pg-sub">Answer some questions to see your analysis.</p><Link href="/practice" className="pg-btn pg-wide">Start practice</Link></>}
      </Card>
      {has && <>
        <Activity data={data} />
        <Weekly data={data} />
        <Monthly data={data} />
        <Card title="Performance Breakdown" icon="target">
          <Art src="/home/trophy.webp" className="pg-podium" />
          <Art src="/progress/books-stack.webp" className="pg-podium-base" />
          <div className="pg-split pg-start">
            <Ring value={total.accuracy} label="Overall" />
            <ul className="pg-parts">{parts.map(([name, n, color]) => <li key={name}><i style={{ background: color }} />{name}<b>{whole ? Math.round((100 * n) / whole) : 0}%</b><small>{n}</small></li>)}</ul>
          </div>
        </Card>
        <Card title="Strong Topics" icon="star" href={b.strong.length > 3 ? "/progress/strong" : undefined}>
          <Art src="/practice/trophy.webp" className="pg-corner" />
          <div className="pg-narrow"><Rows rows={b.strong} limit={3} empty="A topic shows here at 80% or more (from 5 answers)." /></div>
        </Card>
        <Card title="Weak Topics" icon="warn" href={b.weak.length > 3 ? "/progress/weak" : undefined}>
          {b.weak.length ? <Rows rows={b.weak} limit={3} /> : <div className="pg-split"><Art src="/practice/book.webp" className="pg-book" /><p className="pg-center"><b className="pg-good">No topic is under 60%!</b><small>Counted from 5 answers.</small></p></div>}
        </Card>
        {radar.length >= 3 && <Card title="Subject radar" icon="target"><Radar points={radar} /></Card>}
        <Subjects rows={b.bySubject} />
        <div className="pg-trio">
          {([["By Chapter", "/progress/chapters", "/practice/book.webp", b.byChapter, "chapter"], ["By Topic", "/progress/topics", "/practice/i-target.webp", b.byTopic, "topic"], ["By Difficulty", "/progress/difficulty", "/practice/i-bars.webp", b.byDifficulty, "level"]] as const).map(([name, href, art, rows, unit]) => {
            const best = rows.reduce<number | null>((m, r) => (r.accuracy !== null && (m === null || r.accuracy > m) ? r.accuracy : m), null);
            return (
              <Link key={name} href={href} className="pg-card pg-press">
                <img src={art} alt="" aria-hidden="true" />
                <b>{name}</b><small>{rows.length} {rows.length === 1 ? unit : `${unit}s`}</small>
                <span className="pg-go">{best === null ? "Open" : `Best ${best}%`} ›</span>
              </Link>
            );
          })}
        </div>
        <Card title="By Activity" icon="flame"><Rows rows={b.bySource} /></Card>
      </>}
      <Card title="Revision Backlog" icon="calendar">
        <Art src="/progress/calendar-clock.webp" className="pg-side" />
        <Link href="/revise" className="pg-clear pg-press pg-block">
          <dl className="pg-backlog">
            <div data-t={overdue ? "bad" : ""}><dt>Overdue</dt><dd>{overdue}</dd></div>
            <div><dt>Due today</dt><dd>{dueNow}</dd></div>
            <div><dt>Next 7 days</dt><dd>{soon}</dd></div>
          </dl>
          <span className="pg-btn">Open Revision ›</span>
        </Link>
      </Card>
      {data.attempts.length > 0 && <Attempts list={data.attempts} />}
      <Card title="Knowledge Map" className="pg-promo">
        <Art src="/progress/brain-orbit.webp" className="pg-brain" />
        <p className="pg-sub">Find your weak areas and focus more!</p>
        <a href="#map" className="pg-btn">View Map ›</a>
      </Card>
      <KnowledgeMap tree={tree} counts={counts} me={me} />
      {boards.length > 0 && (
        <Card title="Often Asked in Board Exams" icon="star" href="/progress/boards">
          <Art src="/progress/light-bulb.webp" className="pg-bulb" />
          <Art src="/progress/books-stack.webp" className="pg-bulb-base" />
          <ul className="pg-list pg-narrow">{boards.slice(0, 5).map((t) => <li key={t.id}><span>{t.name}<small>{t.subject}</small></span><b>{t.total}</b></li>)}</ul>
        </Card>
      )}
      <section className="pg-card pg-banner">
        <img src="/practice/i-target.webp" alt="" aria-hidden="true" />
        <p><b>{has ? "Keep Going!" : "Aim Higher!"}</b>Your progress matters.</p>
        <Link href="/practice" className="pg-btn">Continue Practice ›</Link>
      </section>
    </div>
  );
}
