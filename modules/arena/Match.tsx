"use client";
import RoomLobby from "@/ui/RoomLobby";
import { Confetti } from "@/ui/Celebrate";
import { Radar } from "@/ui/Art";
import CountUp from "@/ui/CountUp";
import Icon from "@/ui/Icon";
import Skeleton from "@/ui/Skeleton";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Shell from "@/shell/Shell";
import Avatar from "@/ui/Avatar";
import ReportPlayer from "@/ui/ReportPlayer";
import { feedback } from "@/lib/feedback";
import Rich from "@/ui/Rich";
import LevelCard from "@/ui/LevelCard";
import { rpc } from "@/lib/supabase";
import { breakdown, type Points } from "@/lib/score";
import { FORMATS, MODES, clock, place, type Match, type Player } from "@/lib/arena";
import { CompactLoader } from "@/ui/loader/TrivuzLoader";

const ROMAN = ["i", "ii", "iii", "iv", "v", "vi"];
const letters = (text: string) => (/[\u0980-\u09FF]/.test(text) ? ["ক", "খ", "গ", "ঘ", "ঙ", "চ"] : ["A", "B", "C", "D", "E", "F"]);
const face = (p: Player) => ({ display_name: p.name, avatar: p.avatar, frame: null, accessory: null });

function Board({ m }: { m: Match }) {
  const mine = m.players.find((p) => p.me);
  return (
    <ul className="card">
      {m.players.map((p, i) => (
        <li key={i} className={`flex items-center gap-3 py-1 ${p.me ? "font-bold" : ""} ${p.forfeited ? "opacity-50" : ""}`}>
          {m.status === "done" && (m.mode === "ffa" || m.size > 2 && m.mode === "private") && <span className="w-8">{p.placement ? place(p.placement) : "–"}</span>}
          <Avatar me={face(p)} />
          <span className="flex-1 min-w-0 truncate">{p.name}{p.me && " (you)"}
            <span className="muted block text-xs">
              {m.mode === "team" && (p.team === mine?.team ? "Your team" : "Other team")}
              {p.forfeited ? " Left" : m.status === "live" ? (!p.connected ? " Reconnecting…" : p.answered ? " · Answered" : "") : ""}
            </span>
          </span>
          <span className="text-right"><span key={p.score} className="tick font-semibold">{m.status === "done" ? <CountUp to={p.score} /> : p.score}</span>{p.delta !== null && <span className="muted block text-xs">{p.delta > 0 ? "+" : ""}{p.delta} rating</span>}</span>
          {!p.me && m.status === "done" && <ReportPlayer id={p.pid} name={p.name} />}
        </li>
      ))}
    </ul>
  );
}

const signed = (n: number) => `${n > 0 ? "+" : ""}${n}`;
const RESULT = { correct: "Correct", wrong: "Wrong", skipped: "Skipped", timeout: "Time ran out" };

function Breakdown({ points }: { points: Points[] }) {
  const b = breakdown(points);
  return (
    <section className="card space-y-1 stagger" aria-label="How your score was made">
      <h2 className="font-semibold">How your score was made</h2>
      {[["Correct answers", `${b.correct} → +${b.earned}`], ["Wrong, skipped, timed out", `${b.wrong} · ${b.skipped} · ${b.timeout} → ${b.lost}`], ["Speed bonus", `+${b.bonus}`]].map(([k, v]) => (
        <p key={k} className="flex justify-between gap-3"><span className="muted">{k}</span><span>{v}</span></p>
      ))}
      <p className="flex justify-between gap-3 border-t pt-1 font-bold" style={{ borderColor: "var(--line)" }}><span>Total</span><span>{b.total}</span></p>
      <p className="muted">Accuracy {b.accuracy === null ? "–" : `${b.accuracy}%`} · average answer {b.averageSeconds === null ? "–" : `${b.averageSeconds}s`}</p>
    </section>
  );
}

function Room({ id, kind, scope }: { id: string; kind: string | null; scope: string | null }) {
  const router = useRouter();
  const [m, setM] = useState<Match | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [picked, setPicked] = useState<{ position: number; option: number } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const offset = useRef(0);
  const refresh = useRef<() => void>(() => {});

  // Everything comes from the server; this only asks often. A dropped connection just resumes on the next poll.
  useEffect(() => {
    let live = true, running = false, timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      if (running) return;
      running = true;
      clearTimeout(timer);
      let again = true;
      try {
        const sent = Date.now();
        const state = await rpc<Match>("match_state", { p_match: id });
        offset.current = Date.parse(state.server_now) - (sent + Date.now()) / 2;
        if (!live) return;
        setM(state);
        setError("");
        again = state.status === "waiting" || state.status === "live";
      } catch (e) {
        if (!live) return;
        const message = (e as Error).message;
        again = message !== "Match not found";
        setError(again ? "Connection problem. Trying again…" : "This match is no longer open. You may have been away while it was still waiting for players.");
      } finally {
        running = false;
      }
      if (live && again) timer = setTimeout(poll, 1500);
    };
    refresh.current = poll;
    poll();
    const tick = setInterval(() => setNow(Date.now()), 250);
    const back = () => document.visibilityState === "visible" && poll();
    document.addEventListener("visibilitychange", back);
    return () => { live = false; clearTimeout(timer); clearInterval(tick); document.removeEventListener("visibilitychange", back); };
  }, [id]);

  const time = m ? clock(m, now + offset.current) : { countdown: 0, left: 0 };
  // Ask at once when the time for a question runs out, so the answer shows without delay.
  const closed = m?.status === "live" && m.position > 0 && time.left === 0;
  useEffect(() => { if (closed) refresh.current(); }, [closed]);
  const key = m?.question?.correct ?? null, mySelected = m?.question?.selected ?? null;
  useEffect(() => { if (key !== null && mySelected !== null && mySelected >= 0) feedback(key === mySelected ? "right" : "wrong"); }, [key, mySelected, m?.position]);

  const join = useCallback(async (rematch: boolean) => {
    if (!m) return;
    setBusy(true);
    try {
      const next = await rpc<string>("join_match", { p_mode: m.mode, p_format: m.format, p_kind: kind ?? "mixed", p_scope: scope, ...(rematch && { p_rematch: m.id }) });
      router.replace(`/arena/match?id=${next}${kind ? `&kind=${kind}` : ""}${scope ? `&scope=${scope}` : ""}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }, [m, kind, scope, router]);

  async function leave() {
    if (m?.status === "live" && !confirm("Leave this match? It counts as a loss.")) return;
    try {
      await rpc("leave_match", { p_match: id });
      router.replace(m?.mode === "private" ? "/friends" : "/arena");
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function answer(option: number) {
    if (!m) return;
    setPicked({ position: m.position, option });
    try {
      await rpc("answer_match", { p_match: id, p_position: m.position, p_selected: option });
      setError("");
    } catch (e) {
      setPicked(null);
      setError((e as Error).message);
    }
    refresh.current();
  }

  const back = <Link href={m?.mode === "private" ? "/friends" : "/arena"} className="btn w-full">{m?.mode === "private" ? "Back to Friends" : "Back to Arena"}</Link>;
  if (!m) return <>{error ? <p className="error" role="alert">{error}</p> : <Skeleton />}{error && back}</>;

  const title = <p className="muted">{MODES[m.mode][0]} · {FORMATS[m.format][0]} · {m.scope_name ?? "Mixed"}</p>;
  const alert = error && <p className="error" role="alert">{error}</p>;

  if (m.status === "cancelled") return <>{title}<p className="card">This match was cancelled.</p>{back}</>;

  if (m.status === "waiting" && m.mode === "private") return <>{title}<RoomLobby m={m} refresh={() => refresh.current()} leave={leave} /></>;

  if (m.status === "waiting") {
    return (
      <>
        {title}
        <section className="card text-center space-y-2" role="status">
          <Radar><Avatar me={face(m.players.find((p) => p.me) ?? m.players[0])} large /></Radar>
          <CompactLoader label="Waiting for players" size={96} />
          <h1 className="text-2xl font-bold">Waiting for players</h1>
          <p>{m.players.length} of {m.size} joined{m.mode === "ffa" ? " (starts with 3 after 30 seconds)" : ""}</p>
          <p className="muted">Keep this screen open. There are no bots, so it starts when another student joins.</p>
        </section>
        <Board m={m} />
        {alert}
        <button className="btn w-full" onClick={leave}>Cancel</button>
      </>
    );
  }

  if (m.status === "done") {
    const mine = m.players.find((p) => p.me)!;
    const L = letters(m.review?.[0]?.stem ?? "");
    return (
      <>
        {title}
        <div className="relative text-center space-y-2 py-2">
          {mine.outcome === "win" && <Confetti />}
          <span className="burst"><Icon name={mine.outcome === "win" ? "trophy" : mine.outcome === "draw" ? "swords" : "target"} size={44} /></span>
          <h1 className="text-2xl font-bold">
            {(m.mode === "ffa" || m.mode === "private" && m.size > 2) && mine.placement ? `You finished ${place(mine.placement)}` : mine.outcome === "win" ? "You won!" : mine.outcome === "draw" ? "It's a draw" : "You lost"}
          </h1>
        </div>
        <Board m={m} />
        {alert}
        {m.mode !== "private" && (
          <div className="grid grid-cols-2 gap-2">
            <button className="btn btn-primary" disabled={busy} onClick={() => join(false)}>Play again</button>
            <button className="btn" disabled={busy} onClick={() => join(true)}>Rematch</button>
          </div>
        )}
        {m.rules && !!m.review?.length && <Breakdown points={m.review.flatMap((q) => q.points ?? [])} />}
        {m.mode !== "private" && <p className="muted">A rematch starts when the other players tap Rematch too.</p>}
        {back}
        <LevelCard />
        <h2 className="font-semibold">Answers</h2>
        {m.review?.map((q, n) => (
          <details key={n} className="card">
            <summary className="cursor-pointer min-h-11 content-center">{q.selected === q.correct ? <Icon name="check" className="text-[var(--ok)]" label="Correct" /> : q.selected === null || q.selected < 0 ? "–" : <Icon name="cross" className="text-[var(--bad)]" label="Wrong" />} {n + 1}. <Rich text={q.stem} /></summary>
            {q.points && <p className="font-semibold">{RESULT[q.points.result]} · {signed(q.points.base)}{q.points.bonus > 0 && ` and +${q.points.bonus} speed`}{(q.points.result === "correct" || q.points.result === "wrong") && ` · ${(q.points.ms / 1000).toFixed(1)}s of ${q.points.seconds}s`}</p>}
            <ul>{q.options.map((o, i) => <li key={i} className={i === q.correct ? "font-bold" : ""}>{L[i]}. <Rich text={o} />{i === q.correct && <> <Icon name="check" label="Correct answer" /></>}{i === q.selected && i !== q.correct && " (your answer)"}</li>)}</ul>
            {q.explanation && <p className="muted mt-2"><Rich text={q.explanation} /></p>}
          </details>
        ))}
      </>
    );
  }

  const q = m.question;
  if (time.countdown > 0 || !q) {
    return (
      <>
        {title}
        <section className="card text-center" role="status">
          {m.players.length === 2 && <div className="versus py-2"><Avatar me={face(m.players[0])} large /><b>VS</b><Avatar me={face(m.players[1])} large /></div>}
          <p>Get ready</p>
          <p className="text-6xl font-bold"><span key={time.countdown} className="tick">{time.countdown || "…"}</span></p>
        </section>
        <Board m={m} />
        {alert}
      </>
    );
  }

  const chosen = q.selected ?? (picked?.position === m.position ? picked.option : null);
  const L = letters(q.stem + q.options.join(""));
  const locked = chosen !== null || time.left === 0 || m.eliminated;
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <button className="btn" onClick={leave} aria-label="Leave the match"><Icon name="cross" /></button>
        <span className="font-semibold flex-1">Question {m.position} of {m.total}</span>
        <span className={`font-mono text-xl ${time.left <= 5 ? "time-low" : ""}`} role="timer">{time.left}s</span>
      </div>
      <div className={`bar bar-time ${time.left <= 5 ? "low" : ""}`} aria-hidden="true"><i style={{ width: `${(100 * time.left) / m.seconds}%` }} /></div>
      {m.eliminated && <p className="card chip-on" role="status">You are out. Watch how it ends.</p>}
      <article className="card space-y-3">
        {q.stimulus && <div className="rounded-lg p-3" style={{ background: "var(--soft)" }}><Rich text={q.stimulus} /></div>}
        <div className="text-lg font-medium"><Rich text={q.stem} /></div>
        {q.statements.length > 0 && <ol>{q.statements.map((s, i) => <li key={i}>{ROMAN[i] ?? i + 1}. <Rich text={s} /></li>)}</ol>}
        <div className="space-y-2" role="radiogroup">
          {q.options.map((o, i) => {
            const right = q.correct === i;
            const wrong = q.correct !== null && chosen === i && !right;
            return (
              <button key={`${m.position}:${i}`} role="radio" aria-checked={chosen === i} disabled={locked} onClick={() => answer(i)}
                className={`opt w-full text-left rounded-xl border p-3 flex gap-3 ${right ? "opt-right" : wrong ? "opt-wrong" : ""}`}
                style={right ? { background: "var(--okbg)", borderColor: "var(--ok)" } : wrong ? { background: "var(--badbg)", borderColor: "var(--bad)" } : chosen === i ? { background: "var(--soft)", borderColor: "var(--accent)" } : { borderColor: "var(--line)" }}>
                <b>{L[i]}</b><span className="flex-1"><Rich text={o} /></span>{right && <span className="mark"><Icon name="check" label="Correct" /></span>}{wrong && <span className="mark"><Icon name="cross" label="Wrong" /></span>}
              </button>
            );
          })}
        </div>
        {m.rules && q.correct === null && !locked && <button className="btn w-full" onClick={() => answer(-1)}>Skip ({m.rules.skip})</button>}
        {m.rules && q.correct === null && <p className="muted text-sm">Right +{m.rules.correct}, up to +{m.rules.bonus[0]} for speed · wrong {m.rules.wrong} · skip or time out {m.rules.skip}</p>}
        {chosen !== null && q.correct === null && <p className="muted" role="status">{chosen < 0 ? "Skipped." : "Answer locked."} Waiting for the others…</p>}
      </article>
      {alert}
      <Board m={m} />
    </>
  );
}

function FromUrl() {
  const params = useSearchParams();
  const id = params.get("id");
  return id ? <Room key={id} id={id} kind={params.get("kind")} scope={params.get("scope")} /> : <p className="error">No match selected.</p>;
}

export default function Page() {
  return <Shell><Suspense><FromUrl /></Suspense></Shell>;
}
