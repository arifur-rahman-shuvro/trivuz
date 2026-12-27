"use client";
import { useState } from "react";
import { addDays, sum, weekOf, weeks, type Analytics } from "@/lib/analytics";
import { studyTime } from "@/lib/profile";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Answers per day this week, or per week over the last four. */
export function ActivityCard({ data }: { data: Analytics }) {
  const [month, setMonth] = useState(false);
  const bars = month
    ? weeks(data.rows, data.today, 4).map((w, i) => ({ label: i === 3 ? "This week" : `${new Date(w.start).getUTCDate()}/${new Date(w.start).getUTCMonth() + 1}`, n: w.n, seconds: w.seconds, now: i === 3 }))
    : DAYS.map((label, i) => { const day = addDays(weekOf(data.today), i); const s = sum(data.rows.filter((r) => r.day === day)); return { label, n: s.n, seconds: s.seconds, now: day === data.today }; });
  const total = bars.reduce((a, b) => a + b.n, 0), seconds = bars.reduce((a, b) => a + b.seconds, 0), top = Math.max(1, ...bars.map((b) => b.n));
  return (
    <section className="activity" aria-label="Your activity">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Progress</h2>
        <div className="seg" role="group" aria-label="Period">
          <button type="button" aria-pressed={!month} onClick={() => setMonth(false)}>Weekly</button>
          <button type="button" aria-pressed={month} onClick={() => setMonth(true)}>Month</button>
        </div>
      </div>
      <p className="activity-total"><span><b>{total}</b> {total === 1 ? "question" : "questions"}</span><span><b>{studyTime(seconds)}</b></span></p>
      <ul className="activity-bars">
        {bars.map((b) => (
          <li key={b.label} data-now={b.now ? "1" : undefined}>
            <div className="activity-track"><i style={{ height: b.n ? `${Math.max(22, (100 * b.n) / top)}%` : "0" }}>{b.n > 0 && <span>{b.n}</span>}</i></div>
            <span className="activity-day">{b.label}<span className="sr-only">: {b.n} questions</span></span>
          </li>
        ))}
      </ul>
      {!total && <p className="text-sm">No answers in this period yet.</p>}
    </section>
  );
}

/** This week at a glance, with a mark on the days you studied. */
export function WeekStrip({ data }: { data: Analytics }) {
  return (
    <ul className="week" aria-label="This week">
      {DAYS.map((name, i) => {
        const day = addDays(weekOf(data.today), i), done = data.rows.some((r) => r.day === day && r.n > 0);
        return (
          <li key={name} data-now={day === data.today ? "1" : undefined} data-done={done ? "1" : undefined}>
            <span>{name}</span><b>{new Date(day).getUTCDate()}</b><i aria-hidden="true" /><span className="sr-only">{done ? "studied" : "no study"}</span>
          </li>
        );
      })}
    </ul>
  );
}
