"use client";
import Skeleton from "@/ui/Skeleton";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Shell, { useMe } from "@/shell/Shell";
import { rpc, supabase } from "@/lib/supabase";
import { KINDS, percent, windowState, type Attempt, type Exam } from "@/lib/exam";

const when = (iso: string) => new Date(iso).toLocaleString();

function Exams() {
  const router = useRouter();
  const me = useMe();
  const [exams, setExams] = useState<Exam[] | null>(null);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  // Arriving from "See all" on Home.
  useEffect(() => { if (attempts.length && location.hash === "#attempts") document.getElementById("attempts")?.scrollIntoView(); }, [attempts]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [kind, setKind] = useState("");

  useEffect(() => {
    supabase.from("exams").select("*").eq("status", "published").is("tournament_id", null).order("created_at", { ascending: false }).limit(100)
      .then(({ data, error }) => (error ? setError(error.message) : setExams(data as Exam[])));
    rpc<Attempt[]>("my_exam_attempts").then(setAttempts, (e) => setError(e.message));
  }, []);

  async function start(e: Exam) {
    const rules = `${e.question_count} questions, ${e.duration_min} minutes, ${e.total_marks} marks.\n${e.negative > 0 ? `Each wrong answer loses ${e.negative} marks.` : "No negative marking."}\nThe timer keeps running if you leave. Start now?`;
    if (!confirm(rules)) return;
    setBusy(true);
    setError("");
    try {
      router.push(`/session?id=${await rpc<string>("start_exam", { p_exam: e.id })}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <>
      <h1 className="text-2xl font-bold">Exams and mock tests</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {!exams && !error && <Skeleton />}
      {exams?.length === 0 && <p className="muted empty">No exams yet. You can still build a timed test in <Link href="/practice" className="underline">Practice</Link>.</p>}
      {exams && new Set(exams.map((e) => e.kind)).size > 1 && (
        <select className="input" aria-label="Kind of exam" value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="">All kinds</option>
          {[...new Set(exams.map((e) => e.kind))].map((k) => <option key={k} value={k}>{KINDS[k]}</option>)}
        </select>
      )}
      {exams?.filter((e) => (!kind || e.kind === kind) && (!me.level || me.role !== "student" || e.level === me.level)).map((e) => {
        const state = windowState(e);
        const mine = attempts.filter((a) => a.exam_id === e.id);
        const running = mine.find((a) => !a.finished);
        const usedUp = e.attempt_limit !== null && mine.length >= e.attempt_limit;
        return (
          <section key={e.id} className="card space-y-2">
            <p className="muted">{e.level} · {KINDS[e.kind]}</p>
            <h2 className="font-semibold">{e.title}</h2>
            <p>{e.question_count} questions · {e.duration_min} min · {e.total_marks} marks</p>
            <p className="muted">{e.negative > 0 ? `Negative marking: −${e.negative} per wrong answer` : "No negative marking"}{e.attempt_limit ? ` · ${e.attempt_limit} attempt${e.attempt_limit > 1 ? "s" : ""}` : ""}</p>
            {state === "upcoming" && <p className="muted">Opens {when(e.opens_at!)}</p>}
            {state === "open" && e.closes_at && <p className="muted">Closes {when(e.closes_at)}</p>}
            {running ? <Link href={`/session?id=${running.id}`} className="btn btn-primary w-full">Resume</Link>
              : <button className="btn btn-primary w-full" disabled={busy || state !== "open" || usedUp} onClick={() => start(e)}>{usedUp ? "Attempts used" : state === "closed" ? "Closed" : state === "upcoming" ? "Not open yet" : "Start exam"}</button>}
          </section>
        );
      })}

      {attempts.length > 0 && (
        <>
          <h2 id="attempts" className="font-semibold text-lg scroll-mt-24">My attempts</h2>
          <Trend attempts={attempts} />
          <ul className="space-y-2">
            {attempts.map((a, i) => {
              const before = attempts.slice(i + 1).find((x) => x.exam_id === a.exam_id && x.score !== null);
              const change = a.score !== null && before ? Math.round((a.score - before.score!) * 100) / 100 : null;
              return (
                <li key={a.id}>
                  <Link href={`/session?id=${a.id}`} className="card block space-y-1">
                    <span className="flex justify-between gap-3"><b>{a.title}</b><span>{!a.finished ? "Running" : a.released ? `${a.score}/${a.total_marks}` : "Result later"}</span></span>
                    <span className="muted block">{when(a.created_at)}{a.released && ` · ${a.correct} right · ${a.wrong} wrong · blank ${a.unanswered}`}{change !== null && ` · ${change >= 0 ? "+" : ""}${change} since last try`}</span>
                    {a.released && <span className="bar block"><i style={{ width: `${Math.max(0, percent(a)!)}%`, display: "block" }} /></span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </>
  );
}

/** Percentage of the last released exam results, oldest first. */
function Trend({ attempts }: { attempts: Attempt[] }) {
  const [at, setAt] = useState(-1);
  const points = attempts.filter((a) => a.released && a.score !== null).slice(0, 12).reverse().map((a) => ({ a, p: Math.max(0, percent(a)!) }));
  if (points.length < 2) return null;
  const x = (i: number) => 12 + (i * 296) / (points.length - 1), y = (p: number) => 104 - p * 0.9;
  return (
    <figure className="card">
      <figcaption className="font-semibold">Score trend (%)</figcaption>
      <svg viewBox="0 0 320 120" className="w-full" role="group" aria-label={`Last ${points.length} exam scores: ${points.map((q) => q.p + "%").join(", ")}`}>
        {[0, 50, 100].map((v) => <line key={v} x1="12" x2="308" y1={y(v)} y2={y(v)} stroke="var(--line)" />)}
        <polyline fill="none" stroke="var(--accent)" strokeWidth="3" points={points.map((q, i) => `${x(i)},${y(q.p)}`).join(" ")} />
        {points.map((q, i) => <circle key={q.a.id} cx={x(i)} cy={y(q.p)} r={at === i ? 7 : 5} fill="var(--accent)" className="cursor-pointer" tabIndex={0} onClick={() => setAt(i)} onFocus={() => setAt(i)}><title>{`${q.a.title}: ${q.p}%`}</title></circle>)}
      </svg>
      <p className="muted text-sm" aria-live="polite">{points[at] ? `${points[at].a.title}: ${points[at].p}% on ${new Date(points[at].a.created_at).toLocaleDateString()}` : `Latest ${points.at(-1)!.p}% · first shown ${points[0].p}%. Tap a point for details.`}</p>
    </figure>
  );
}

export default function Page() {
  return <Shell><Exams /></Shell>;
}
