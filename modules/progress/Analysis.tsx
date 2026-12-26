"use client";
import Skeleton from "@/ui/Skeleton";
import { useEffect, useState } from "react";
import { useMe } from "@/shell/Shell";
import { rpc } from "@/lib/supabase";
import { mySubjects } from "@/lib/profile";
import { stat, type Count } from "@/lib/stats";
import { mastery, MASTERY } from "@/lib/xp";
import type { Subject } from "@/lib/curriculum";
import { addDays, compare, group, months, sum, weekOf, weeks, type Analytics, type Sum } from "@/lib/analytics";

const line = (s: Sum) => `${s.accuracy === null ? "–" : s.accuracy + "%"} · ${s.n} answered${s.pace ? ` · ${s.pace}s each` : ""}`;

function Lines({ title, rows, empty }: { title: string; rows: (Sum & { name: string })[]; empty?: string }) {
  if (!rows.length && !empty) return null;
  return (
    <section className="card">
      <h2 className="font-semibold">{title}</h2>
      {!rows.length && <p className="muted">{empty}</p>}
      {rows.map((r) => <div key={r.name} className="flex justify-between gap-3 py-1"><span>{r.name}</span><span className="muted text-right">{line(r)}</span></div>)}
    </section>
  );
}

function Columns({ title, items }: { title: string; items: (Sum & { label: string })[] }) {
  const top = Math.max(1, ...items.map((i) => i.n));
  const [picked, setPicked] = useState("");
  const chosen = items.find((i) => i.label === picked);
  return (
    <section className="card">
      <h2 className="font-semibold">{title}</h2>
      <div className="flex items-end gap-1 h-32">
        {items.map((i) => (
          <button key={i.label} type="button" className={`flex-1 flex flex-col justify-end items-center h-full cursor-pointer rounded ${picked === i.label ? "chip-on" : ""}`} aria-pressed={picked === i.label} aria-label={`${i.label}: ${line(i)}`} onClick={() => setPicked(picked === i.label ? "" : i.label)}>
            <span className="text-[10px] muted">{i.n ? (i.accuracy === null ? "" : `${i.accuracy}%`) : ""}</span>
            <span className="w-full rounded-t" style={{ height: `${(80 * i.n) / top}%`, background: "var(--accent)" }} />
            <span className="text-[10px] muted">{i.label}</span>
          </button>
        ))}
      </div>
      <p className="muted text-xs" aria-live="polite">{chosen ? `${chosen.label}: ${line(chosen)}` : "Height: questions answered. Number: accuracy. Tap a bar for details."}</p>
    </section>
  );
}

function Radar({ points }: { points: { name: string; value: number }[] }) {
  const at = (i: number, r: number) => {
    const a = (2 * Math.PI * i) / points.length - Math.PI / 2;
    return [150 + r * Math.cos(a), 110 + r * Math.sin(a)];
  };
  const ring = (r: number) => points.map((_, i) => at(i, r).join(",")).join(" ");
  return (
    <svg viewBox="0 0 300 220" className="w-full max-w-sm mx-auto" role="img" aria-label={points.map((p) => `${p.name} ${p.value}%`).join(", ")}>
      {[25, 50, 75].map((r) => <polygon key={r} points={ring(r)} fill="none" stroke="var(--line)" />)}
      <polygon points={points.map((p, i) => at(i, (75 * p.value) / 100).join(",")).join(" ")} fill="var(--accent)" fillOpacity="0.25" stroke="var(--accent)" strokeWidth="2" />
      {points.map((p, i) => { const [x, y] = at(i, 92); return <text key={p.name} x={x} y={y} textAnchor="middle" fontSize="10" fill="currentColor">{p.name.slice(0, 14)} {p.value}%</text>; })}
    </svg>
  );
}

type Due = { due: string; today: string; state: string };

export default function Analysis({ tree, counts }: { tree: Subject[]; counts: Count[] }) {
  const me = useMe();
  const [data, setData] = useState<Analytics | null>(null);
  const [revision, setRevision] = useState<Due[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    rpc<Analytics>("my_analytics").then(setData, (e) => setError(e.message));
    rpc<Due[]>("my_revision").then(setRevision, () => {});
  }, []);
  if (!data) return error ? <p className="error">{error}</p> : <Skeleton />;

  const { rows, today } = data;
  const topics = new Map(tree.flatMap((s) => s.chapters.flatMap((c) => c.topics.map((t) => [t.id, { topic: t.name, chapter: c.name, subject: `${s.level} ${s.name}` }] as const))));
  const byTopic = group(rows, (r) => topics.get(r.topic_id)?.topic);
  const bySubject = group(rows, (r) => topics.get(r.topic_id)?.subject);
  const all = sum(rows);
  const change = compare(rows, today);
  const delta = change.now.accuracy !== null && change.then.accuracy !== null ? change.now.accuracy - change.then.accuracy : null;
  const rated = byTopic.filter((t) => t.checked >= 5);
  const weak = rated.filter((t) => t.accuracy! < 60).sort((a, b) => a.accuracy! - b.accuracy!).slice(0, 5);
  const strong = rated.filter((t) => t.accuracy! >= 80).sort((a, b) => b.accuracy! - a.accuracy!).slice(0, 5);
  const days = group(rows, (r) => r.day);
  const busiest = Math.max(1, ...days.map((d) => d.n));
  const heat = Array.from({ length: 98 }, (_, i) => addDays(weekOf(today), i - 91)).filter((d) => d <= today);
  const open = revision.filter((r) => r.state !== "mastered");
  const overdue = open.filter((r) => r.due < r.today).length;
  const dueNow = open.filter((r) => r.due === r.today).length;
  const soon = open.filter((r) => r.due > r.today && r.due <= addDays(r.today, 7)).length;
  const radar = bySubject.filter((s) => s.accuracy !== null).slice(0, 8).map((s) => ({ name: s.name, value: s.accuracy! }));
  const SOURCES = { practice: "Practice", revision: "Revision", exam: "Exams", battle: "Boss battles", arena: "Arena matches" };

  // Topics that appear most in board questions.
  const boards = new Map<string, { total: number; years: Set<number> }>();
  for (const c of counts) {
    if (!c.board) continue;
    const b = boards.get(c.topic_id) ?? { total: 0, years: new Set<number>() };
    b.total += c.total;
    if (c.year) b.years.add(c.year);
    boards.set(c.topic_id, b);
  }
  const frequent = [...boards].sort((a, b) => b[1].total - a[1].total).slice(0, 8);

  return (
    <>
      <section className="card">
        <h2 className="font-semibold">Overall</h2>
        <p className="text-2xl font-bold">{all.accuracy === null ? "–" : `${all.accuracy}%`} <span className="muted text-base font-normal">accuracy</span></p>
        <p className="muted">{all.n} answers · {Math.round(all.seconds / 60)} minutes{all.pace ? ` · ${all.pace}s per question` : ""}</p>
        {delta !== null && <p className={delta >= 0 ? "success" : "error"}>{delta >= 0 ? "▲" : "▼"} {Math.abs(delta)} points against the 30 days before</p>}
      </section>
      {!rows.length && <p className="card">Answer some questions to see your analysis.</p>}
      {rows.length > 0 && (
        <>
          <section className="card">
            <h2 className="font-semibold">Daily activity</h2>
            <div className="grid grid-rows-7 grid-flow-col gap-1 justify-start mt-2">
              {heat.map((d) => {
                const n = days.find((x) => x.name === d)?.n ?? 0;
                return <span key={d} title={`${d}: ${n} answers`} className="w-3.5 h-3.5 rounded-sm" style={{ background: n ? "var(--accent)" : "var(--soft)", opacity: n ? 0.35 + (0.65 * n) / busiest : 1 }} />;
              })}
            </div>
            <p className="muted text-xs mt-1">Last 14 weeks. Darker means more answers.</p>
          </section>
          <Columns title="Weekly progress" items={weeks(rows, today, 8).map((w) => ({ ...w, label: `${Number(w.start.slice(8))}/${Number(w.start.slice(5, 7))}` }))} />
          <Columns title="Monthly progress" items={months(rows, today, 6).map((m) => ({ ...m, label: new Date(m.month + "-01").toLocaleString("en", { month: "short", timeZone: "UTC" }) }))} />
          <Lines title="Strong topics" rows={strong} empty="A topic shows here at 80% or more (from 5 answers)." />
          <Lines title="Weak topics" rows={weak} empty="No topic is under 60% (from 5 answers)." />
          {radar.length >= 3 && <section className="card"><h2 className="font-semibold">Subject radar</h2><Radar points={radar} /></section>}
          <Lines title="By subject" rows={bySubject} />
          <Lines title="By chapter" rows={group(rows, (r) => topics.get(r.topic_id)?.chapter)} />
          <Lines title="By topic" rows={byTopic} />
          <Lines title="By difficulty" rows={group(rows, (r) => r.difficulty).map((r) => ({ ...r, name: r.name[0].toUpperCase() + r.name.slice(1) }))} />
          <Lines title="By activity" rows={group(rows, (r) => SOURCES[r.source])} />
        </>
      )}
      <section className="card">
        <h2 className="font-semibold">Revision backlog</h2>
        <p>{overdue} overdue · {dueNow} due today · {soon} in the next 7 days</p>
      </section>
      {data.attempts.length > 0 && (
        <section className="card">
          <h2 className="font-semibold">Recent attempts</h2>
          {data.attempts.map((a, i) => {
            const pct = Math.round((100 * a.correct) / a.total);
            const same = data.attempts.slice(i + 1).find((x) => x.name === a.name);
            const d = same ? pct - Math.round((100 * same.correct) / same.total) : null;
            return (
              <div key={a.id} className="py-1">
                <div className="flex justify-between gap-3"><span>{a.name}<span className="muted block text-xs">{new Date(a.at).toLocaleDateString()} · {Math.round(a.seconds / 60)} min</span></span><span>{a.correct}/{a.total}{d !== null && d !== 0 && <span className={d > 0 ? "success" : "error"}> {d > 0 ? "▲" : "▼"}{Math.abs(d)}</span>}</span></div>
                <div className="bar"><i style={{ width: `${pct}%` }} /></div>
              </div>
            );
          })}
        </section>
      )}
      <section className="card">
        <h2 className="font-semibold">Knowledge map</h2>
        {mySubjects(tree, me).map((s) => (
          <div key={s.id} className="py-1">
            <p className="muted">{s.level} {s.name}</p>
            <div className="flex flex-wrap gap-1">
              {s.chapters.flatMap((c) => c.topics).map((t) => {
                const x = stat(counts, [t.id]);
                if (!x.total) return null;
                const step = mastery(x.total, x.attempted, x.attempted - x.incorrect);
                return <span key={t.id} title={`${t.name}: ${MASTERY[step]}`} aria-label={`${t.name}: ${MASTERY[step]}`} className="w-6 h-6 rounded border" style={{ borderColor: "var(--line)", background: step ? `color-mix(in srgb, var(--accent) ${step * 25}%, transparent)` : undefined }} />;
              })}
            </div>
          </div>
        ))}
        <p className="muted text-xs">One square per topic; darker is better known.</p>
      </section>
      {frequent.length > 0 && (
        <section className="card">
          <h2 className="font-semibold">Often asked in board exams</h2>
          {frequent.map(([id, b]) => <div key={id} className="flex justify-between gap-3 py-1"><span>{topics.get(id)?.topic ?? "Topic"}</span><span className="muted text-right">{b.total} questions{b.years.size > 0 && ` · ${[...b.years].sort().slice(-4).join(", ")}`}</span></div>)}
        </section>
      )}
    </>
  );
}
