"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Shell from "@/shell/Shell";
import Skeleton from "@/ui/Skeleton";
import WeakTopics from "@/ui/WeakTopics";
import { rpc } from "@/lib/supabase";
import { chapterLabel } from "@/lib/curriculum";
import { stat } from "@/lib/stats";
import { summarize, type Rev } from "@/lib/revision";
import { subjectTopics, useBank } from "@/lib/useBank";

const art = (path: string, className?: string) => <img src={`/${path}.webp`} alt="" aria-hidden="true" className={className} />;
const ARROW = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6" /></svg>;
const SWOOSH = <svg className="rv-swoosh" viewBox="0 0 250 22" fill="none" stroke="#6f4cf0" strokeLinecap="round" aria-hidden="true"><path strokeWidth="6" d="M4 17Q100 0 244 7" /></svg>;
const BIRDS = <svg className="rv-birds" viewBox="0 0 60 44" fill="none" stroke="#3f86e8" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M22 6q4-5 7 0q3-5 8-3M42 22q4-5 7 0q4-4 9-2M4 40q4-6 7 0q3-5 8-2" /></svg>;

const STATES = [
  ["learning", "Learning", "Missed or guessed, and not yet answered right on two later days."],
  ["reviewing", "Reviewing", "Answered right on two later days. Come back to them a few more times."],
  ["mastered", "Mastered", "Answered right on four later days."],
] as const;

const dayLabel = (day: string) => new Date(day + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

function Revise() {
  const router = useRouter();
  const { data, error } = useBank();
  const [rows, setRows] = useState<Rev[] | null>(null);
  const [busy, setBusy] = useState("");
  const [failed, setFailed] = useState("");
  const [state, setState] = useState("");
  const [how, setHow] = useState(false);
  const [plan, setPlan] = useState(false);
  const [day, setDay] = useState("");
  const [open, setOpen] = useState("");
  const [all, setAll] = useState(false);
  const [empty, setEmpty] = useState("");
  useEffect(() => { rpc<Rev[]>("my_revision").then(setRows, (e) => setFailed(e.message)); }, []);

  const loaded = !!data && !!rows;
  const topicsAll = data ? data.tree.flatMap(subjectTopics) : [];
  const bookmarked = data ? stat(data.counts, topicsAll).bookmarked : 0;
  const sum = summarize(rows ?? []);
  const off = !loaded || !!busy;

  async function start(key: string, fn: () => Promise<string>) {
    setBusy(key);
    setFailed("");
    try {
      router.push(`/session?id=${await fn()}`);
    } catch (e) {
      setFailed((e as Error).message);
      setBusy("");
    }
  }
  const revise = (key: string, kind: string, topics: string[] | null = null) =>
    start(key, () => rpc<string>("create_revision_session", { p_kind: kind, p_topics: topics, p_count: kind === "due" ? 30 : 20 }));
  const session = (key: string, topics: string[], filter: string, count: number) =>
    start(key, () => rpc<string>("create_session", { p_topics: topics, p_filter: filter, p_difficulty: ["easy", "medium", "hard"], p_count: count, p_mode: "tutor" }));

  const tiles = [
    { key: "all", icon: "revise/mistakes", name: "All Mistakes", count: rows?.length ?? 0, none: "No mistakes saved yet.", go: () => revise("all", "all") },
    { key: "repeated", icon: "revise/repeated", name: "Repeated", count: sum.repeated, none: "Nothing has been missed twice.", go: () => revise("repeated", "repeated") },
    { key: "hard", icon: "revise/difficult", name: "Difficult", count: sum.hard, none: "No hard questions are waiting.", go: () => revise("hard", "hard") },
    { key: "bookmarked", icon: "revise/bookmark", name: "Bookmarks", count: bookmarked, none: "Bookmark a question during practice to see it here.", go: () => session("bookmarked", topicsAll, "bookmarked", 20) },
  ];

  const chapters = (data?.tree ?? []).flatMap((su) => {
    const biology = /জীব|bio/i.test(su.name);
    return su.chapters.map((c) => {
      const topics = c.topics.map((t) => ({ ...t, list: (rows ?? []).filter((r) => r.topic_id === t.id) })).filter((t) => t.list.length);
      return { id: c.id, name: `${su.level} · ${su.name} · ${chapterLabel(c)}`, topics, list: topics.flatMap((t) => t.list), biology };
    }).filter((c) => c.list.length);
  });
  const tally = (list: Rev[]) => `${summarize(list).due} due · ${list.filter((r) => r.state === "mastered").length}/${list.length}`;
  const picked = sum.upcoming.find((d) => d.day === day);

  return (
    <div className="rv-wrap">
      <div className="rv">
        <div className="rv-hero">
          {art("practice/leaf-cluster", "rv-leaf")}
          {BIRDS}
          {art("revise/hero", "rv-art")}
          <h1>Revision</h1>
          <p>Revise. Remember. Excel.</p>
          {SWOOSH}
        </div>

        {(error || failed) && <p className="error" role="alert">{error || failed}</p>}

        <div className="rv-box rv-states" role="group" aria-label="Your revision states" aria-busy={!loaded}>
          {STATES.map(([key, label]) => (
            <button key={key} data-tone={key} aria-expanded={state === key} aria-controls="rv-state" onClick={() => setState(state === key ? "" : key)}>
              {art(`revise/${key}`)}
              <b>{loaded ? sum.states[key] : "–"}</b>
              <span>{label}</span>
            </button>
          ))}
        </div>
        {state && <p id="rv-state" className="rv-box rv-note">{STATES.find((s) => s[0] === state)![2]}</p>}

        <section className="rv-box rv-quick" aria-labelledby="rv-quick">
          <h2 id="rv-quick"><i>{art("practice/i-bolt")}</i>Quick Actions</h2>
          <button className="rv-how" aria-expanded={how} aria-controls="rv-how" onClick={() => setHow(!how)}>How it works? {ARROW}</button>
          <div className="rv-tiles">
            {tiles.map((t) => (
              <button key={t.key} data-tone={t.key} disabled={off} aria-busy={busy === t.key} onClick={() => (t.count ? t.go() : setEmpty(empty === t.key ? "" : t.key))}>
                {art(t.icon)}
                <b>{t.name}</b>
                <b>({loaded ? t.count : "–"})</b>
              </button>
            ))}
          </div>
          {empty && <p role="status">{tiles.find((t) => t.key === empty)!.none}</p>}
          {how && <p id="rv-how">A question joins when you get it wrong or mark it as a guess. Each later day you answer it correctly, the wait grows: 1, 3, 7, 14, then 30 days. A wrong answer starts again. “Unsure” or “Guess” halves the wait, and a guess does not count. Two such days means Reviewing; four means Mastered.</p>}
        </section>

        <Link href="/revise/notebook" className="rv-notebook">{art("practice/book")}Open Mistake Notebook {ARROW}</Link>

        <section className="rv-box rv-days" aria-labelledby="rv-days">
          <header>
            {art("revise/date")}
            <h2 id="rv-days">Next 14 Days</h2>
            <button className="rv-more" aria-expanded={plan} aria-controls="rv-plan" onClick={() => setPlan(!plan)}>{plan ? "Close" : "See All"} {ARROW}</button>
          </header>
          {art("revise/calendar", "rv-calendar")}
          <ol>
            {(sum.upcoming.length ? sum.upcoming : emptyDays()).map((d, i) => (
              <li key={d.day}>
                <button data-today={i === 0 ? "1" : undefined} data-picked={day === d.day ? "1" : undefined} disabled={off} aria-busy={i === 0 && busy === "due"}
                  aria-label={i === 0 && d.count ? `Start today’s revision: ${d.count} questions` : `${dayLabel(d.day)}: ${d.count} questions`}
                  onClick={() => (i === 0 && d.count ? revise("due", "due") : setDay(day === d.day ? "" : d.day))}>
                  <span>{dayLabel(d.day)}</span>
                  <b>{d.count}</b>
                </button>
              </li>
            ))}
          </ol>
          {picked && <p role="status">{picked.count ? `${picked.count} ${picked.count === 1 ? "question comes" : "questions come"} back on ${dayLabel(picked.day)}.` : `Nothing is due on ${dayLabel(picked.day)}.`}</p>}
          {plan && (
            <div id="rv-plan" className="rv-plan">
              <p><b>{sum.due}</b> due today · <b>{sum.week}</b> in the next 7 days</p>
              {sum.due > 30 && <p>Start with 30. The oldest come first and the rest can wait.</p>}
              <button disabled={off || !sum.due} onClick={() => revise("due", "due")}>{sum.due > 30 ? "Revise 30 now" : "Start today’s revision"} {ARROW}</button>
            </div>
          )}
          {!plan && sum.due > 0 && <small>Tap today to start revising.</small>}
        </section>

        <Link href="/revise/history" className="rv-box rv-history">
          <i>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.500-5.800M4 4v4h4M12 8v4.500l3 2" /></svg>
          </i>
          <b>Revision History</b>
          {art("revise/history")}
        </Link>

        <section className="rv-box rv-chapters" aria-labelledby="rv-chapters">
          <header>
            <i className="rv-tri" />
            <h2 id="rv-chapters">By chapter and topic</h2>
            {chapters.length > 2 && <button className="rv-more" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Show less" : "See All"} {ARROW}</button>}
          </header>
          {!loaded && !failed && !error && <Skeleton rows={2} />}
          {loaded && !chapters.length && <p className="rv-none">Nothing here yet. Questions appear after you get one wrong or mark it as a guess.</p>}
          {(all ? chapters : chapters.slice(0, 2)).map((c, i) => (
            <div key={c.id} className="rv-chapter">
              <button className="rv-row" aria-expanded={open === c.id} onClick={() => setOpen(open === c.id ? "" : c.id)}>
                <i>{art(c.biology && i % 2 ? "revise/dna" : "revise/books")}</i>
                <span className="rv-name"><b>{c.name}</b><small>{c.topics.map((t) => t.name).join(", ")}</small></span>
                <span className="rv-tally">{tally(c.list)}<b>Mastered</b></span>
                <span className="rv-go">{ARROW}</span>
              </button>
              {open === c.id && (
                <div className="rv-topics">
                  <button disabled={off} onClick={() => revise(c.id, "all", c.topics.map((t) => t.id))}>Practise this chapter {ARROW}</button>
                  {c.topics.map((t) => (
                    <div key={t.id}>
                      <span>{t.name}<small>{tally(t.list)} Mastered</small></span>
                      <button disabled={off} onClick={() => revise(t.id, "all", [t.id])}>Practise</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </section>

        <WeakTopics busy={off} onPractise={(topic) => session(topic, [topic], "all", 10)} />
      </div>
    </div>
  );
}

/** Today and the 13 days after it, before anything is scheduled. */
function emptyDays() {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date());
  return Array.from({ length: 14 }, (_, i) => ({ day: new Date(Date.parse(today + "T00:00:00Z") + i * 86400000).toISOString().slice(0, 10), count: 0 }));
}

export default function Page() {
  return <Shell><Revise /></Shell>;
}
