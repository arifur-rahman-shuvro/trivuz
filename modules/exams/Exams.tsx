"use client";
import Skeleton from "@/ui/Skeleton";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Icon from "@/ui/Icon";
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

  const shown = exams?.filter((e) => (!kind || e.kind === kind) && (!me.level || me.role !== "student" || e.level === me.level));
  const kinds = [...new Set(exams?.map((e) => e.kind) ?? [])];

  return (
    <div className="tp">
      <header className="tp-hero">
        <div>
          <h1>Exams and<br /> mock tests</h1>
          <p>Test your knowledge,<br /> track your progress!</p>
          <span className="tp-swoosh" aria-hidden="true" />
        </div>
        <img className="tp-art" src="/three/mock-hero.webp" alt="" width="720" height="565" />
      </header>
      {error && <p className="error" role="alert">{error}</p>}
      {!exams && !error && <Skeleton />}
      {shown?.length === 0 && <p className="tp-card">No exams yet. You can still build a timed test in <Link href="/practice" className="underline">Practice</Link>.</p>}
      {kinds.length > 1 && (
        <div className="tp-chips" role="group" aria-label="Kind of exam">
          {["", ...kinds].map((k) => <button key={k} className="tp-chip" aria-pressed={kind === k} onClick={() => setKind(k)}>{k ? KINDS[k as Exam["kind"]] : "All kinds"}</button>)}
        </div>
      )}
      {shown?.map((e) => {
        const state = windowState(e);
        const mine = attempts.filter((a) => a.exam_id === e.id);
        const running = mine.find((a) => !a.finished);
        const usedUp = e.attempt_limit !== null && mine.length >= e.attempt_limit;
        const label = usedUp ? "Attempts used" : state === "closed" ? "Closed" : state === "upcoming" ? "Not open yet" : "Start exam";
        return (
          <section key={e.id} className="tp-card tp-exam">
            <span className="tp-burst" aria-hidden="true"><i /><i /><i /></span>
            <p className="tp-level">{e.level} · {KINDS[e.kind]}</p>
            <h2><i aria-hidden="true" />{e.title}</h2>
            <ul className="tp-facts">
              <li><i className="tp-q" aria-hidden="true">?</i><span><b>{e.question_count}</b> questions</span></li>
              <li><Icon name="clock" size={22} className="tp-clock" /><span><b>{e.duration_min}</b> min</span></li>
              <li><img src="/practice/i-star.webp" alt="" width="22" height="22" /><span><b>{e.total_marks}</b> marks</span></li>
            </ul>
            <p className="tp-shield">
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2 4 5v6c0 5 3.400 9 8 11 4.600-2 8-6 8-11V5z" /><path d="m8 12 3 3 5-6" fill="none" stroke="#fff" strokeWidth="2.400" strokeLinecap="round" strokeLinejoin="round" /></svg>
              {e.negative > 0 ? `Negative marking: −${e.negative} per wrong answer` : "No negative marking"}{e.attempt_limit ? ` · ${e.attempt_limit} attempt${e.attempt_limit > 1 ? "s" : ""}` : ""}
            </p>
            {state === "upcoming" && <p className="tp-note">Opens {when(e.opens_at!)}</p>}
            {state === "open" && e.closes_at && <p className="tp-note">Closes {when(e.closes_at)}</p>}
            {running ? <Link href={`/session?id=${running.id}`} className="tp-cta"><Play />Resume<span aria-hidden="true">→</span></Link>
              : <button className="tp-cta" disabled={busy || state !== "open" || usedUp} onClick={() => start(e)}><Play />{busy ? "Starting…" : label}<span aria-hidden="true">→</span></button>}
          </section>
        );
      })}

      {attempts.length > 0 && (
        <>
          <h2 id="attempts" className="tp-h2 scroll-mt-24">My attempts</h2>
          <Trend attempts={attempts} />
          <ul className="tp-list">
            {attempts.map((a, i) => {
              const before = attempts.slice(i + 1).find((x) => x.exam_id === a.exam_id && x.score !== null);
              const change = a.score !== null && before ? Math.round((a.score - before.score!) * 100) / 100 : null;
              return (
                <li key={a.id}>
                  <Link href={`/session?id=${a.id}`} className="tp-card tp-attempt">
                    <span className="flex justify-between gap-3"><b>{a.title}</b><span>{!a.finished ? "Running" : a.released ? `${a.score}/${a.total_marks}` : "Result later"}</span></span>
                    <span className="tp-note block">{when(a.created_at)}{a.released && ` · ${a.correct} right · ${a.wrong} wrong · blank ${a.unanswered}`}{change !== null && ` · ${change >= 0 ? "+" : ""}${change} since last try`}</span>
                    {a.released && <span className="bar block"><i style={{ width: `${Math.max(0, percent(a)!)}%`, display: "block" }} /></span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

const Play = () => <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4v16l13-8z" /></svg>;

/** Percentage of the last released exam results, oldest first. */
function Trend({ attempts }: { attempts: Attempt[] }) {
  const [at, setAt] = useState(-1);
  const points = attempts.filter((a) => a.released && a.score !== null).slice(0, 12).reverse().map((a) => ({ a, p: Math.max(0, percent(a)!) }));
  if (points.length < 2) return null;
  const x = (i: number) => 12 + (i * 296) / (points.length - 1), y = (p: number) => 104 - p * 0.9;
  return (
    <figure className="tp-card">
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
