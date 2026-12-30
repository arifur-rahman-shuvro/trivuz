"use client";
import BrightHome from "./BrightHome";
import { ResultsCard, TournamentsCard, type Loaded } from "./BrightLists";
import type { Analytics } from "@/lib/analytics";
import Link from "next/link";
import { useEffect, useState } from "react";
import Shell, { useMe } from "@/shell/Shell";
import { rpc, supabase } from "@/lib/supabase";
import { summarize, type Rev } from "@/lib/revision";
import { windowState, type Attempt, type Exam } from "@/lib/exam";
import { examPlan, mySubjects } from "@/lib/profile";
import { stat } from "@/lib/stats";
import { subjectTopics, useBank } from "@/lib/useBank";
import { nextStep } from "@/lib/next";
import type { Insights } from "@/lib/insights";
import type { Home as ArenaHome } from "@/lib/arena";
import type { Tournament } from "@/lib/tournament";
import type { SessionRow as Row } from "@/ui/SessionList";

type Dash = { today: string; today_answered: number; today_correct: number; total_answered: number; total_correct: number; total_checked: number; total_seconds: number; streak: number; week_answered: number };

function Home() {
  const me = useMe();
  const bank = useBank();
  const [dash, setDash] = useState<Dash | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [due, setDue] = useState(0);
  const [exams, setExams] = useState<Exam[]>([]);
  const [exAttempts, setAttempts] = useState<Loaded<Attempt>>(null);
  const [error, setError] = useState("");
  const [cups, setCups] = useState<Loaded<Tournament>>(null);
  const [weak, setWeak] = useState<Insights["weak"][number] | null>(null);
  const [live, setLive] = useState<string | null>(null);
  const [activity, setActivity] = useState<Analytics | null>(null);
  useEffect(() => {
    rpc<Analytics>("my_analytics").then(setActivity, () => {});
    rpc<Row[]>("my_sessions").then(setRows, (e) => setError(e.message));
    rpc<Dash>("my_dashboard").then(setDash, (e) => setError(e.message));
    // The rest is extra: a failure just leaves the card out.
    rpc<Rev[]>("my_revision").then((r) => setDue(summarize(r).due), () => {});
    rpc<Insights>("my_insights").then((d) => setWeak(d.weak?.[0] ?? null), () => {});
    rpc<ArenaHome>("arena_home").then((d) => setLive(d.live), () => {});
    rpc<Attempt[]>("my_exam_attempts").then(setAttempts, () => setAttempts(false));
    rpc<{ items: Tournament[] }>("tournaments_list").then((d) => setCups(d.items), () => setCups(false));
    supabase.from("exams").select("*").eq("status", "published").is("tournament_id", null).order("opens_at").limit(100).then(({ data }) => setExams((data ?? []) as Exam[]));
  }, []);

  const unused = bank.data ? stat(bank.data.counts, mySubjects(bank.data.tree, me).flatMap(subjectTopics)) : null;
  const plan = dash && unused ? examPlan(me.exam_date, dash.today, unused.total - unused.attempted) : null;
  const upcoming = exams.filter((e) => (!me.level || e.level === me.level) && windowState(e) !== "closed" && (e.opens_at || e.closes_at)).slice(0, 3);
  const attempts = exAttempts || [];
  const results = attempts.filter((a) => a.finished && a.released).slice(0, 3);
  const nextCups = (cups || []).filter((t) => (t.status === "published" || t.status === "running") && (!t.level || t.level === me.level)).sort((a, b) => a.starts_at.localeCompare(b.starts_at)).slice(0, 3);
  const open = rows?.find((r) => !r.finished);
  const openExam = upcoming.find((e) => windowState(e) === "open" && e.closes_at && !attempts.some((a) => a.exam_id === e.id));
  // Wait for the basics, so the suggestion does not jump around.
  const step = dash && rows ? nextStep({ openSession: open?.id ?? null, liveMatch: live, openExam: openExam?.title ?? null, due, weak, todayAnswered: dash.today_answered, dailyTarget: me.daily_target }) : null;
  const done = dash ? Math.min(100, Math.round((100 * dash.today_answered) / me.daily_target)) : 0;

  const extras = (
    <>
      {plan && (
        <section className="card">
          <h2 className="font-semibold">{plan.days === 0 ? "Exam today. Good luck!" : `${plan.days} ${plan.days === 1 ? "day" : "days"} to your exam`}</h2>
          {plan.days > 0 && <p className="muted">{plan.perDay > 0 ? `About ${plan.perDay} new ${plan.perDay === 1 ? "question" : "questions"} a day covers the rest of the question bank` : "You have tried every question"}{due ? `, plus ${due} to revise today.` : "."}</p>}
        </section>
      )}

      {upcoming.length > 0 && (
        <section className="card">
          <h2 className="font-semibold">Scheduled exams</h2>
          {upcoming.map((e) => (
            <Link key={e.id} href="/exams" className="block py-1">{e.title}<span className="muted block">{windowState(e) === "upcoming" ? `Opens ${new Date(e.opens_at!).toLocaleString()}` : e.closes_at ? `Open until ${new Date(e.closes_at).toLocaleString()}` : "Open now"}</span></Link>
          ))}
        </section>
      )}
    </>
  );

  return <BrightHome {...{ me, dash, rows, activity, step, error, done, extras, bank: bank.data ?? null }}>
    <TournamentsCard items={cups && nextCups} />
    <ResultsCard items={exAttempts && results} />
  </BrightHome>;
}

export default function Page() {
  return <Shell><Home /></Shell>;
}
