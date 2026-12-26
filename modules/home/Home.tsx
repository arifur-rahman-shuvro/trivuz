"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Shell, { useMe } from "@/shell/Shell";
import { rpc, supabase } from "@/lib/supabase";
import { summarize, type Rev } from "@/lib/revision";
import { windowState, type Attempt, type Exam } from "@/lib/exam";
import { examPlan, mySubjects, studyTime } from "@/lib/profile";
import { stat } from "@/lib/stats";
import { subjectTopics, useBank } from "@/lib/useBank";
import Announcements from "@/ui/Announcements";
import InstallCard from "@/ui/InstallCard";
import LevelCard from "@/ui/LevelCard";
import Mastery from "@/ui/Mastery";
import type { Tournament } from "@/lib/tournament";
import SessionList, { type SessionRow as Row } from "@/ui/SessionList";

type Dash = { today: string; today_answered: number; today_correct: number; total_answered: number; total_correct: number; total_checked: number; total_seconds: number; streak: number; week_answered: number };

function Home() {
  const me = useMe();
  const bank = useBank();
  const [dash, setDash] = useState<Dash | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [due, setDue] = useState(0);
  const [exams, setExams] = useState<Exam[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [error, setError] = useState("");
  const [cups, setCups] = useState<Tournament[]>([]);
  useEffect(() => {
    rpc<Row[]>("my_sessions").then(setRows, (e) => setError(e.message));
    rpc<Dash>("my_dashboard").then(setDash, (e) => setError(e.message));
    // The rest is extra: a failure just leaves the card out.
    rpc<Rev[]>("my_revision").then((r) => setDue(summarize(r).due), () => {});
    rpc<Attempt[]>("my_exam_attempts").then(setAttempts, () => {});
    rpc<{ items: Tournament[] }>("tournaments_list").then((d) => setCups(d.items), () => {});
    supabase.from("exams").select("*").eq("status", "published").is("tournament_id", null).order("opens_at").limit(100).then(({ data }) => setExams((data ?? []) as Exam[]));
  }, []);

  const unused = bank.data ? stat(bank.data.counts, mySubjects(bank.data.tree, me).flatMap(subjectTopics)) : null;
  const plan = dash && unused ? examPlan(me.exam_date, dash.today, unused.total - unused.attempted) : null;
  const upcoming = exams.filter((e) => (!me.level || e.level === me.level) && windowState(e) !== "closed" && (e.opens_at || e.closes_at)).slice(0, 3);
  const results = attempts.filter((a) => a.finished && a.released).slice(0, 3);
  const nextCups = cups.filter((t) => (t.status === "published" || t.status === "running") && (!t.level || t.level === me.level)).sort((a, b) => a.starts_at.localeCompare(b.starts_at)).slice(0, 3);
  const open = rows?.find((r) => !r.finished);
  const done = dash ? Math.min(100, Math.round((100 * dash.today_answered) / me.daily_target)) : 0;

  return (
    <>
      <h1 className="text-2xl font-bold">Hello, {me.display_name}</h1>
      {error && <p className="error">{error}</p>}
      <Announcements level={me.level} />
      <InstallCard />
      <LevelCard />

      <section className="card space-y-2">
        <div className="flex justify-between gap-3"><h2 className="font-semibold">Today</h2><span className="font-semibold">🔥 {dash?.streak ?? 0}-day streak</span></div>
        <p>{dash?.today_answered ?? 0} of {me.daily_target} questions{dash && dash.today_answered > 0 ? ` · ${dash.today_correct} correct` : ""}</p>
        <div className="bar" role="progressbar" aria-label="Daily target" aria-valuemin={0} aria-valuemax={100} aria-valuenow={done}><i style={{ width: `${done}%` }} /></div>
        {done >= 100 && <p className="muted">Daily target reached ✓</p>}
        {dash && me.weekly_target && (
          <>
            <p>This week: {dash.week_answered} of {me.weekly_target}{dash.week_answered >= me.weekly_target ? " ✓" : ""}</p>
            <div className="bar" role="progressbar" aria-label="Weekly target" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round((100 * dash.week_answered) / me.weekly_target))}><i style={{ width: `${Math.min(100, (100 * dash.week_answered) / me.weekly_target)}%` }} /></div>
          </>
        )}
      </section>

      {plan && (
        <section className="card">
          <h2 className="font-semibold">{plan.days === 0 ? "Exam today. Good luck!" : `${plan.days} ${plan.days === 1 ? "day" : "days"} to your exam`}</h2>
          {plan.days > 0 && <p className="muted">{plan.perDay > 0 ? `About ${plan.perDay} new ${plan.perDay === 1 ? "question" : "questions"} a day covers the rest of the question bank` : "You have tried every question"}{due ? `, plus ${due} to revise today.` : "."}</p>}
        </section>
      )}

      {open ? <Link href={`/session?id=${open.id}`} className="btn btn-primary w-full">Continue your last test</Link>
        : <Link href="/practice" className="btn btn-primary w-full">Start a 10-minute mission</Link>}
      {due > 0 && <Link href="/revise" className="card block chip-on"><b>{due} {due === 1 ? "question" : "questions"} due for revision today →</b></Link>}
      <div className="grid grid-cols-3 gap-3">
        <Link href="/practice" className="btn !px-1">New test</Link>
        <Link href="/exams" className="btn !px-1">Exams</Link>
        <Link href="/offline" className="btn !px-1">Offline</Link>
      </div>
      <Link href="/notes" className="btn w-full">📘 Notes and formula sheets</Link>

      <div className="grid grid-cols-3 gap-3">
        {[["Solved", dash?.total_answered ?? "–"], ["Accuracy", dash?.total_checked ? Math.round((100 * dash.total_correct) / dash.total_checked) + "%" : "–"], ["Study time", dash ? studyTime(dash.total_seconds) : "–"]].map(([k, v]) => (
          <div key={k} className="card"><div className="muted">{k}</div><div className="text-xl font-bold">{v}</div></div>
        ))}
      </div>

      {upcoming.length > 0 && (
        <section className="card">
          <h2 className="font-semibold">Scheduled exams</h2>
          {upcoming.map((e) => (
            <Link key={e.id} href="/exams" className="block py-1">{e.title}<span className="muted block">{windowState(e) === "upcoming" ? `Opens ${new Date(e.opens_at!).toLocaleString()}` : e.closes_at ? `Open until ${new Date(e.closes_at).toLocaleString()}` : "Open now"}</span></Link>
          ))}
        </section>
      )}
      {nextCups.length > 0 && (
        <section className="card">
          <h2 className="font-semibold">Upcoming tournaments</h2>
          {nextCups.map((t) => (
            <Link key={t.id} href={`/tournaments/view?id=${t.id}`} className="block py-1">{t.title}<span className="muted block">{t.status === "running" ? "Running now" : `Starts ${new Date(t.starts_at).toLocaleString()}`}{t.registered ? " · you are in" : ""}</span></Link>
          ))}
        </section>
      )}
      {bank.data && <Mastery subjects={mySubjects(bank.data.tree, me)} counts={bank.data.counts} />}
      {results.length > 0 && (
        <section className="card">
          <h2 className="font-semibold">Recent exam results</h2>
          {results.map((a) => <Link key={a.id} href={`/session?id=${a.id}`} className="flex justify-between gap-3 min-h-11 items-center"><span>{a.title}</span><b>{a.score}/{a.total_marks}</b></Link>)}
        </section>
      )}

      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Recent tests</h2>
        {!!rows?.length && <Link href="/history" className="muted underline min-h-11 content-center">See all</Link>}
      </div>
      {rows && rows.length === 0 && <p className="muted">No tests yet.</p>}
      <SessionList rows={rows?.slice(0, 3) ?? []} />
    </>
  );
}

export default function Page() {
  return <Shell><Home /></Shell>;
}
