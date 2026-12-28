"use client";
import { useEffect, useRef, useState } from "react";
import { sum, type Analytics } from "@/lib/analytics";
import { studyTime } from "@/lib/profile";
import { rpc } from "@/lib/supabase";

const day = (d: string) => new Date(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** How many questions were solved on each date, newest first. */
export default function DateCounts() {
  const [data, setData] = useState<Analytics | null>(null);
  const [error, setError] = useState("");
  const [all, setAll] = useState(false);
  const box = useRef<HTMLElement>(null);
  useEffect(() => { rpc<Analytics>("my_analytics").then(setData, (e) => setError(e.message)); }, []);
  // Arriving from the Home calendar: the card only has its height once the rows are in.
  useEffect(() => { if (data && location.hash === "#dates") box.current?.scrollIntoView(); }, [data]);

  const dates = data ? [...new Set(data.rows.map((r) => r.day))].sort().reverse() : [];
  return (
    <section ref={box} id="dates" className="card scroll-mt-24" aria-label="Questions by date">
      <h2 className="font-semibold">Questions by date</h2>
      {error && <p className="error">{error}</p>}
      {!data && !error && <p className="muted">Loading…</p>}
      {data && !dates.length && <p className="muted">No questions solved yet.</p>}
      <ul>
        {dates.slice(0, all ? undefined : 14).map((d) => {
          const s = sum(data!.rows.filter((r) => r.day === d));
          return (
            <li key={d} className="flex justify-between gap-3 py-2 border-b border-[var(--line)] last:border-0">
              <span>{d === data!.today ? "Today" : day(d)}<span className="muted block">{studyTime(s.seconds)}{s.accuracy !== null && ` · ${s.accuracy}% correct`}</span></span>
              <b className="whitespace-nowrap self-center">{s.n} {s.n === 1 ? "question" : "questions"}</b>
            </li>
          );
        })}
      </ul>
      {dates.length > 14 && <button type="button" className="btn w-full mt-2" onClick={() => setAll(!all)}>{all ? "Show less" : `Show all ${dates.length} days`}</button>}
    </section>
  );
}
