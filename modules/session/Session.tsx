"use client";
import CountUp from "@/ui/CountUp";
import Icon from "@/ui/Icon";
import ExamIcon from "@/ui/ExamIcon";
import Skeleton from "@/ui/Skeleton";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import LevelCard from "@/ui/LevelCard";
import BossBar from "@/ui/BossBar";
import Shell, { useMe } from "@/shell/Shell";
import Rich from "@/ui/Rich";
import { optionOrder } from "@/lib/shuffle";
import { marks } from "@/lib/exam";
import { statementHint } from "@/lib/statements";
import { feedback } from "@/lib/feedback";
import { rpc, supabase } from "@/lib/supabase";

type Q = {
  position: number; question_id: string; selected: number | null; flagged: boolean; bookmarked: boolean; seconds: number;
  stimulus: string | null; stem: string; statements: string[]; options: string[]; difficulty: string; source: string | null; board?: string | null; year?: number | null;
  topic: string; chapter: string; subject: string;
  key: { correct: number; explanation: string | null; option_explanations: string[]; steps?: string[] } | null;
};
type ExamRules = { title: string; total_marks: number; negative: number; shuffle: boolean; release_at: string | null };
type Data = { exam?: ExamRules | null; id: string; mode: "tutor" | "timed"; finished: boolean; deadline: string | null; server_now: string; questions: Q[] };

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const ROMAN = ["i", "ii", "iii", "iv", "v", "vi"];
const letters = (q: Q) => (/[\u0980-\u09FF]/.test(q.stem + q.options.join("")) ? ["ক", "খ", "গ", "ঘ", "ঙ", "চ"] : ["A", "B", "C", "D", "E", "F"]);

function Session({ id }: { id: string }) {
  const me = useMe();
  const router = useRouter();
  const [reasons, setReasons] = useState<Record<number, string>>({});
  const [data, setData] = useState<Data | null>(null);
  const [at, setAt] = useState(0);
  const [draft, setDraft] = useState<number | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [omr, setOmr] = useState(false);
  const [allNumbers, setAllNumbers] = useState(false);
  const [struck, setStruck] = useState<Set<string>>(new Set());
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  const [sure, setSure] = useState<string | null>(null);
  const [shuffle] = useState(() => { try { return localStorage.getItem("shuffle") === "1"; } catch { return false; } });
  const shownAt = useRef(Date.now());
  const offset = useRef(0);

  const load = useCallback(async () => {
    try {
      const d = await rpc<Data>("get_session", { p_session: id });
      offset.current = Date.parse(d.server_now) - Date.now();
      setData(d);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, [id]);
  useEffect(() => { load(); }, [load]);
  const finish = useCallback(async () => {
    try { await rpc("finish_session", { p_session: id }); await load(); } catch (e) { setError((e as Error).message); }
  }, [id, load]);
  useEffect(() => { setDraft(null); setSure(null); shownAt.current = Date.now(); }, [at]);

  useEffect(() => {
    if (!data?.deadline || data.finished) return setLeft(null);
    const end = Date.parse(data.deadline);
    let fired = false;
    const tick = () => {
      const s = Math.max(0, Math.ceil((end - Date.now() - offset.current) / 1000));
      setLeft(s);
      if (s === 0 && !fired) { fired = true; setTimeout(load, 500); }
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [data?.deadline, data?.finished, load]);

  // The phone's status bar takes the violet of the reference while a test is open.
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (!meta || document.documentElement.dataset.theme !== "light") return;
    const before = meta.getAttribute("content")!;
    meta.setAttribute("content", "#4c3cdc");
    return () => meta.setAttribute("content", before);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const current = data?.questions[at];
  const revealed = current?.key ? current.position : null;
  const [seen, setSeen] = useState<{ position: number; counts: number[] } | null>(null);
  useEffect(() => {
    if (revealed === null) return;
    let live = true;
    // Extra information only, so a failure here stays silent.
    rpc<number[] | null>("option_stats", { p_session: id, p_position: revealed }).then((counts) => { if (live && counts) setSeen({ position: revealed, counts }); }, () => {});
    return () => { live = false; };
  }, [id, revealed]);

  // Only for an answer given just now in tutor mode, not when reviewing.
  const answered = useRef<number | null>(null);
  useEffect(() => {
    if (!current?.key || answered.current !== current.position) return;
    answered.current = null;
    feedback(current.selected === current.key.correct ? "right" : "wrong");
  }, [current]);

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    try { await fn(); await load(); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }

  if (!data) return error ? <p className="error">{error}</p> : <Skeleton />;

  const q = data.questions[at];
  const L = letters(q);
  const stats = q.key && seen?.position === q.position ? seen.counts : null;
  // order[shown position] = the option's original index; answers are always sent as original indexes.
  const order = (data.exam ? data.exam.shuffle : shuffle) ? optionOrder(`${id}:${q.position}`, q.options) : q.options.map((_, i) => i);
  const chosen = draft ?? q.selected;
  const answeredCount = data.questions.filter((x) => x.selected !== null).length;
  const score = data.finished ? data.questions.filter((x) => x.key && x.selected === x.key.correct).length : 0;
  const exam = data.exam;
  // Answers can be held back until the exam's release time.
  const hidden = data.finished && !data.questions.some((x) => x.key);
  const slowest = [...data.questions].filter((x) => x.seconds > 0).sort((a, b) => b.seconds - a.seconds).slice(0, 3);
  const spent = data.questions.reduce((n, x) => n + x.seconds, 0);
  const locked = data.finished || (data.mode === "tutor" && q.selected !== null);
  const answer = (option: number) =>
    run(async () => {
      // Recorded before the answer is shown, so it says how the student really felt.
      if (sure && data.mode === "tutor") await rpc("set_confidence", { p_session: id, p_position: q.position, p_confidence: sure });
      if (data.mode === "tutor") answered.current = q.position;
      await rpc("answer_question", { p_session: id, p_position: q.position, p_selected: option, p_seconds: q.seconds + Math.round((Date.now() - shownAt.current) / 1000) });
    });

  const pick = (i: number) => (data.mode === "tutor" ? setDraft(i) : answer(i));
  const flag = () => run(() => rpc("set_flag", { p_session: id, p_position: q.position, p_flagged: !q.flagged }));
  const strike = (i: number) => {
    const key = `${q.position}:${i}`;
    const next = new Set(struck);
    if (!next.delete(key)) next.add(key);
    setStruck(next);
  };
  // Keyboard: A–F or 1–6 choose, Enter submits, arrows move, M marks (flags).
  keys.current = (e) => {
    const el = e.target as HTMLElement;
    if (e.ctrlKey || e.metaKey || e.altKey || el.closest("input, textarea, select")) return;
    const k = e.key.toLowerCase();
    const option = "abcdef".includes(k) && k.length === 1 ? "abcdef".indexOf(k) : Number(k) - 1;
    if (k === "arrowleft" && at > 0) setAt(at - 1);
    else if (k === "arrowright" && at < data.questions.length - 1) setAt(at + 1);
    else if (k === "enter" && !el.closest("button, a") && data.mode === "tutor" && !locked && draft !== null && !busy) answer(draft);
    else if (k === "m" && !data.finished && !busy) flag();
    else if (option >= 0 && option < q.options.length && !locked && !busy) pick(order[option]);
  };

  const last = at === data.questions.length - 1;
  const submitting = data.mode === "tutor" && !locked && !omr && draft !== null;
  const done = Math.round((100 * answeredCount) / data.questions.length);
  // The reference shows three rows of numbers: the block of 21 holding the current question.
  const from = allNumbers ? 0 : Math.floor(at / 21) * 21;
  const numbers = data.questions.slice(from, allNumbers ? undefined : from + 21);
  const finishTest = () => {
    const open = data.questions.length - answeredCount;
    if (confirm(open ? `${open} unanswered. Finish the test?` : "Finish the test?")) run(() => rpc("finish_session", { p_session: id }));
  };

  return (
    <div className="ex">
      {data.finished && hidden && (
        <section className="card space-y-2">
          <h1 className="text-2xl font-bold">Submitted</h1>
          <p>You answered {answeredCount} of {data.questions.length}.</p>
          {exam?.release_at && <p className="muted">Result and answers appear on {new Date(exam.release_at).toLocaleString()}.</p>}
          <Link href="/exams" className="btn w-full">Back to exams</Link>
        </section>
      )}
      <BossBar id={id} finished={data.finished} total={data.questions.length} at={at} finish={finish}
        answers={data.questions.map((x) => ({ right: x.key && x.selected !== null ? x.selected === x.key.correct : null }))} />
      {data.finished && <LevelCard />}
      {data.finished && !hidden && (
        <section className="card">
          {exam && <p className="muted">{exam.title}</p>}
          <h1 className="text-2xl font-bold"><CountUp to={score} /> / {data.questions.length} correct</h1>
          {exam && <p className="text-lg font-semibold">Marks: {marks(score, answeredCount - score, data.questions.length, exam.total_marks, exam.negative)} / {exam.total_marks}</p>}
          <p className="muted">{answeredCount - score} incorrect · {data.questions.length - answeredCount} unanswered{answeredCount > 0 && ` · ${Math.round((100 * score) / answeredCount)}% accuracy`}</p>
          {answeredCount > 0 && <p className="muted">Time {mmss(spent)} · about {Math.round(spent / answeredCount)}s per answered question</p>}
          {slowest.length > 1 && (
            <p className="muted">Slowest: {slowest.map((x) => <button key={x.position} className="underline mr-2" onClick={() => setAt(x.position - 1)}>Q{x.position} ({mmss(x.seconds)})</button>)}</p>
          )}
          <Link href={exam ? "/exams" : "/practice"} className="btn btn-primary w-full my-2">{exam ? "Back to exams" : "Practise more"}</Link>
          {score < data.questions.length && (
            <button className="btn w-full mb-2" disabled={busy} onClick={async () => {
              setBusy(true);
              try { router.push(`/session?id=${await rpc<string>("retry_session", { p_session: id })}`); } catch (e) { setError((e as Error).message); }
              setBusy(false);
            }}>Retry my mistakes ({data.questions.length - score})</button>
          )}
          {error && <p className="error" role="alert">{error}</p>}
          {(["subject", "chapter", "topic", "difficulty"] as const).map((level) => (
            <details key={level} open={level === "topic"}>
              <summary className="cursor-pointer min-h-11 content-center font-semibold">By {level}</summary>
              <ul>
                {[...new Set(data.questions.map((x) => x[level]))].map((name) => {
                  const group = data.questions.filter((x) => x[level] === name);
                  return <li key={name} className="flex justify-between gap-3"><span>{name}</span><span>{group.filter((x) => x.key && x.selected === x.key.correct).length}/{group.length}</span></li>;
                })}
              </ul>
            </details>
          ))}
        </section>
      )}

      <div className="ex-top">
        <Link href={exam ? "/exams" : "/practice"} className="ex-round" aria-label="Leave the test; your answers are saved"><ExamIcon name="close" size={24} /></Link>
        <h1>Question {at + 1} of {data.questions.length}</h1>
        {left !== null && <span className={`ex-timer ${left <= 60 ? "ex-low" : ""}`} role="timer"><ExamIcon name="clock" />{mmss(left).replace(":", " : ")}</span>}
      </div>
      {!data.finished && (
        <div className="ex-progress">
          <div role="progressbar" aria-label="Answered" aria-valuemin={0} aria-valuemax={data.questions.length} aria-valuenow={answeredCount}><i style={{ width: `${done}%` }} /></div>
          <span>{done}%</span>
        </div>
      )}

      {data.mode === "timed" && !data.finished && (
        <button className="ex-omr" aria-pressed={omr} onClick={() => setOmr(!omr)}><ExamIcon name="sheet" />{omr ? "Back to question" : "OMR Sheet"}</button>
      )}
      {omr && !data.finished ? (
        <section className="ex-card" aria-label="OMR answer sheet">
          <p className="muted">Fill one circle for each question, as on a board answer sheet. A filled circle can be changed until you finish.</p>
          {data.questions.map((x, n) => {
            const mix = (exam ? exam.shuffle : shuffle) ? optionOrder(`${id}:${x.position}`, x.options) : x.options.map((_, i) => i);
            return (
              <div key={x.position} role="radiogroup" aria-label={`Question ${n + 1}`} className="flex items-center gap-1 py-1 border-b" style={{ borderColor: "var(--line)" }}>
                <button className="w-9 min-h-11 text-left underline" aria-label={`Read question ${n + 1}`} onClick={() => { setAt(n); setOmr(false); }}>{n + 1}</button>
                {mix.map((i, k) => (
                  <button key={i} role="radio" aria-checked={x.selected === i} aria-label={letters(x)[k]} disabled={busy} className="omr-bubble"
                    onClick={() => run(() => rpc("answer_question", { p_session: id, p_position: x.position, p_selected: i, p_seconds: x.seconds }))}>{letters(x)[k]}</button>
                ))}
              </div>
            );
          })}
        </section>
      ) : (
      <article className="ex-card ex-question space-y-3">
        <div className="ex-meta">
          <p><ExamIcon name="book" size={18} fill /><span>{q.subject} · {q.chapter}</span></p>
          <em data-d={q.difficulty}><ExamIcon name="star" size={15} fill />{q.difficulty}</em>
        </div>
        <p className="ex-small">{q.topic}{q.board || q.year ? ` · ${[q.board, q.year].filter(Boolean).join(" ")}` : ""}{q.source ? ` · ${q.source}` : ""}</p>
        {q.stimulus && <div className="rounded-lg p-3" style={{ background: "var(--soft)" }}><Rich text={q.stimulus} /></div>}
        <div className="ex-stem"><Rich text={q.stem} /></div>
        {q.statements.length > 0 && <ol>{q.statements.map((s, i) => <li key={i}>{ROMAN[i] ?? i + 1}. <Rich text={s} /></li>)}</ol>}

        {q.key && q.selected !== null && <p className="sr-only" role="status">{q.selected === q.key.correct ? "Correct" : "Wrong"}</p>}
        <div className="ex-options" role="radiogroup" aria-label="Options">
          {order.map((i, shown) => {
            const o = q.options[i];
            const right = q.key?.correct === i;
            const wrong = q.key && q.selected === i && !right;
            return (
              <div key={`${q.position}:${i}`}>
                <div className="flex gap-2">
                <button role="radio" aria-checked={chosen === i} disabled={busy || locked}
                  onClick={() => pick(i)}
                  className={`opt ex-opt flex-1 min-w-0 ${right ? "opt-right" : wrong ? "opt-wrong" : ""} ${chosen === i && !q.key ? "chip-on" : ""} ${!q.key && struck.has(`${q.position}:${i}`) ? "line-through opacity-50" : ""}`}
                  style={right ? { background: "var(--okbg)", borderColor: "var(--ok)" } : wrong ? { background: "var(--badbg)", borderColor: "var(--bad)" } : { borderColor: chosen === i ? "var(--accent)" : "var(--line)" }}>
                  <b>{L[shown]}</b><span className="flex-1 min-w-0"><Rich text={o} /></span>
                  {right && <span className="mark"><Icon name="check" /> Correct</span>}{wrong && <span className="mark"><Icon name="cross" /> Your answer</span>}
                  {!q.key && <i className="ex-radio" aria-hidden="true" />}
                </button>
                {!locked && <button className="ex-strike" aria-label={`Cross out option ${L[shown]}`} aria-pressed={struck.has(`${q.position}:${i}`)} onClick={() => strike(i)}><Icon name="block" /></button>}
                </div>
                {stats && <p className="muted pl-9">{Math.round((100 * stats[i]) / stats.reduce((a, b) => a + b, 0))}% of students chose this</p>}
                {q.key?.option_explanations[i] && <p className="muted pl-9"><Rich text={q.key.option_explanations[i]} /></p>}
              </div>
            );
          })}
        </div>

        {data.mode === "tutor" && !locked && (
          <div className="flex items-center gap-2" role="group" aria-label="How sure are you? (optional)">
            <span className="muted">How sure?</span>
            {(["sure", "unsure", "guess"] as const).map((v) => <button key={v} className={`btn flex-1 !px-1 capitalize ${sure === v ? "chip-on" : ""}`} aria-pressed={sure === v} onClick={() => setSure(sure === v ? null : v)}>{v}</button>)}
          </div>
        )}
        {q.key && q.selected !== null && q.selected !== q.key.correct && (
          <div className="border-t pt-3 space-y-2" style={{ borderColor: "var(--line)" }}>
            {q.statements.length > 0 && statementHint(q.options, q.selected, q.key.correct) && <p className="font-semibold">{statementHint(q.options, q.selected, q.key.correct)}</p>}
            <p className="muted" id="why">Why did this one go wrong?</p>
            <div className="flex flex-wrap gap-2" role="group" aria-labelledby="why">
              {([["unknown", "Did not know"], ["misread", "Misread"], ["calculation", "Calculation"], ["forgot", "Forgot"]] as const).map(([v, l]) => (
                <button key={v} className={`btn ${reasons[q.position] === v ? "chip-on" : ""}`} aria-pressed={reasons[q.position] === v}
                  onClick={() => rpc("set_reason", { p_session: id, p_position: q.position, p_reason: v }).then(() => setReasons((r) => ({ ...r, [q.position]: v })), (e) => setError(e.message))}>{l}</button>
              ))}
            </div>
          </div>
        )}
        {!!q.key?.steps?.length && (
          <div className="border-t pt-3" style={{ borderColor: "var(--line)" }}><h2 className="font-semibold">Step by step</h2><ol className="list-decimal pl-5 space-y-1">{q.key.steps.map((s, i) => <li key={i}><Rich text={s} /></li>)}</ol></div>
        )}
        {q.key?.explanation && <div className="border-t pt-3" style={{ borderColor: "var(--line)" }}><h2 className="font-semibold">Explanation</h2><Rich text={q.key.explanation} /></div>}

        <div className="ex-tools">
          {!data.finished && (
            <button aria-pressed={q.flagged} disabled={busy} onClick={flag}><ExamIcon name="flag" fill={q.flagged} />{exam ? (q.flagged ? "Marked" : "Mark for review") : q.flagged ? "Flagged" : "Flag"}</button>
          )}
          <button aria-pressed={q.bookmarked} disabled={busy} onClick={() => run(async () => {
            const res = q.bookmarked
              ? await supabase.from("bookmarks").delete().eq("user_id", me.id).eq("question_id", q.question_id)
              : await supabase.from("bookmarks").insert({ question_id: q.question_id });
            if (res.error) throw new Error(res.error.message);
          })}><ExamIcon name="star" fill={q.bookmarked} />{q.bookmarked ? "Saved" : "Bookmark"}</button>
        </div>
        <Report key={q.question_id} question={q.question_id} />
      </article>
      )}

      {error && <p className="error" role="alert">{error}</p>}
      <div className="ex-steps">
        <button className="ex-prev" disabled={at === 0} onClick={() => setAt(at - 1)}><ExamIcon name="back" />Previous</button>
        {submitting ? <button className="ex-next" disabled={busy} onClick={() => answer(draft!)}>Submit<ExamIcon name="tick" /></button>
          : last && !data.finished ? <button className="ex-next" disabled={busy} onClick={finishTest}>Finish<ExamIcon name="tick" /></button>
          : <button className="ex-next" disabled={last} onClick={() => setAt(at + 1)}>Next<ExamIcon name="next" /></button>}
      </div>

      <nav className="ex-card ex-palette" aria-label="Question palette">
        <div>
          {numbers.map((x, n) => {
            const i = from + n;
            const state = x.key ? (x.selected === x.key.correct ? "right" : x.selected === null ? "" : "wrong") : x.selected !== null ? "done" : "";
            return (
              <button key={x.position} onClick={() => setAt(i)} data-s={state} aria-current={i === at ? "true" : undefined} aria-label={`Question ${i + 1}${x.selected !== null ? ", answered" : ""}${x.flagged ? ", flagged" : ""}`}>
                {i + 1}{x.flagged && <ExamIcon name="flag" size={11} fill />}
              </button>
            );
          })}
        </div>
        {data.questions.length > 21 && <button className="ex-all" aria-expanded={allNumbers} onClick={() => setAllNumbers(!allNumbers)}>{allNumbers ? "Show less" : `Show all ${data.questions.length}`}</button>}
      </nav>

      {!data.finished && !last && <button className="ex-finish" disabled={busy} onClick={finishTest}>Finish test</button>}
    </div>
  );
}

function Report({ question }: { question: string }) {
  const [reason, setReason] = useState("wrong_answer");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <details className="ex-report">
      <summary><i aria-hidden="true">!</i><span>Report a problem</span><ExamIcon name="chev" size={18} /></summary>
      <form className="space-y-2" onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await rpc("report_question", { p_question: question, p_reason: reason, p_note: note });
          setMsg({ ok: true, text: "Report sent. Thank you." });
        } catch (err) {
          setMsg({ ok: false, text: (err as Error).message });
        }
        setBusy(false);
      }}>
        <select className="input" aria-label="Problem" value={reason} onChange={(e) => setReason(e.target.value)}>
          <option value="wrong_answer">The answer is wrong</option>
          <option value="typo">Typo or formatting</option>
          <option value="unclear">The question is unclear</option>
          <option value="other">Something else</option>
        </select>
        <textarea className="input" rows={2} maxLength={500} placeholder="Details (optional)" aria-label="Details" value={note} onChange={(e) => setNote(e.target.value)} />
        {msg && <p className={msg.ok ? "success" : "error"} role="status">{msg.text}</p>}
        <button className="btn" disabled={busy}>Send report</button>
      </form>
    </details>
  );
}

function FromUrl() {
  const id = useSearchParams().get("id");
  return id ? <Session key={id} id={id} /> : <p className="error">No test selected.</p>;
}

export default function Page() {
  return <Shell><Suspense><FromUrl /></Suspense></Shell>;
}
