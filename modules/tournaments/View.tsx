"use client";
import Icon from "@/ui/Icon";
import Skeleton from "@/ui/Skeleton";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import Shell, { useMe } from "@/shell/Shell";
import Avatar from "@/ui/Avatar";
import ReportPlayer from "@/ui/ReportPlayer";
import { rpc } from "@/lib/supabase";
import { CATEGORIES, FORMATS, isOver, phase, rules, type View } from "@/lib/tournament";

const when = (iso: string) => new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });

function Detail({ id }: { id: string }) {
  const me = useMe();
  const router = useRouter();
  const [t, setT] = useState<View | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => rpc<View>("tournament_view", { p_id: id }).then(setT, (e) => setError(e.message)), [id]);
  useEffect(() => {
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [load]);

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try { await fn(); await load(); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }
  async function play(exam: string) {
    setBusy(true);
    try {
      router.push(`/session?id=${await rpc<string>("start_exam", { p_exam: exam })}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  if (!t) return error ? <p className="error" role="alert">{error}</p> : <Skeleton />;

  const open = phase(t, Date.parse(t.server_now)) === "Registration open";
  const paired = t.format !== "single";
  const points = t.format === "league" || t.format === "swiss";
  const rounds = [...new Set(t.pairings.map((p) => p.round))].reverse();

  return (
    <>
      <Link href="/tournaments" className="muted underline">← All tournaments</Link>
      <h1 className="text-2xl font-bold">{t.title}</h1>
      <p className="muted">{CATEGORIES[t.category]} · {FORMATS[t.format]} · {t.level ?? "SSC and HSC"}</p>
      <section className="card space-y-2">
        <p><b>{phase(t, Date.parse(t.server_now))}</b> · {t.players} of {t.max_players} joined</p>
        {t.status === "cancelled" && <p>{t.cancel_reason}</p>}
        {t.status === "published" && <p className="muted">Register before {when(t.reg_closes_at)}. Starts {when(t.starts_at)}.</p>}
        {t.placement && <p><Icon name="medal" /> You finished in place {t.placement}{t.status === "completed" ? " (provisional)" : ""}</p>}
        {open && !t.registered && me.role === "student" && (
          <>
            <button className="btn btn-primary w-full" disabled={busy} onClick={() => run(() => rpc("register_tournament", { p_id: id }))}>Register</button>
            <p className="muted">Other players will see your display name, picture and results in this tournament.</p>
          </>
        )}
        {me.role !== "student" && t.status === "published" && <p className="muted">Staff accounts cannot compete.</p>}
        {open && t.registered && <button className="btn w-full" disabled={busy} onClick={() => run(() => rpc("register_tournament", { p_id: id, p_join: false }))}>Withdraw</button>}
        {t.registered && !open && t.status === "published" && <p className="muted">You are registered.</p>}
      </section>
      {error && <p className="error" role="alert">{error}</p>}

      <section className="card">
        <h2 className="font-semibold">Schedule</h2>
        {t.schedule.map((r) => (
          <div key={r.round} className="flex items-center justify-between gap-3 py-2">
            <span><b>Round {r.round}</b><span className="muted block">{when(r.opens_at)} to {when(r.closes_at)}</span></span>
            {r.can_play ? (r.session ? <Link href={`/session?id=${r.session}`} className="btn btn-primary">Open paper</Link>
                : <button className="btn btn-primary" disabled={busy} onClick={() => play(r.exam_id)}>Play</button>)
              : r.session && r.done ? <Link href={`/session?id=${r.session}`} className="btn">Review</Link>
              : <span className="muted">{r.done ? "Finished" : ""}</span>}
          </div>
        ))}
      </section>

      {t.standings.length > 0 && (
        <section className="card">
          <h2 className="font-semibold">{t.status === "published" ? "Players" : "Standings"}</h2>
          <ol>
            {t.standings.map((p, i) => (
              <li key={i} className={`flex items-center gap-3 py-2 ${p.me ? "font-bold" : ""} ${p.disqualified || p.eliminated_round ? "opacity-60" : ""}`}>
                <span className="w-7 text-center">{p.placement ?? "–"}</span>
                <Avatar me={{ display_name: p.name, avatar: p.avatar, frame: null, accessory: null }} />
                <span className="flex-1 min-w-0 truncate">{p.name}{p.me && " (you)"}
                  {(p.disqualified || p.eliminated_round) && <span className="muted block text-xs">{p.disqualified ? "Disqualified" : `Out in round ${p.eliminated_round}`}</span>}
                </span>
                {p.played > 0 && <span className="text-right">{points ? `${p.points} pts` : `${p.marks} marks`}{points && <span className="muted block text-xs">{p.marks} marks</span>}</span>}
                {!p.me && <ReportPlayer id={p.pid} name={p.name} />}
              </li>
            ))}
          </ol>
        </section>
      )}

      {paired && rounds.length > 0 && (
        <section className="card">
          <h2 className="font-semibold">{t.format === "knockout" ? "Bracket" : "Pairings"}</h2>
          {rounds.map((r, i) => (
            <details key={r} open={i === 0}>
              <summary className="cursor-pointer min-h-11 content-center">Round {r}</summary>
              <ul>
                {t.pairings.filter((p) => p.round === r).map((p) => (
                  <li key={p.board} className={`flex justify-between gap-3 py-1 ${p.mine ? "chip-on rounded-lg px-2" : ""}`}>
                    <span className={p.winner === "a" ? "font-bold" : ""}>{p.a}{p.a_marks !== null && ` (${p.a_marks})`}</span>
                    <span className="muted">{p.bye ? "free pass" : "vs"}</span>
                    <span className={`text-right ${p.winner === "b" ? "font-bold" : ""}`}>{p.bye ? "" : p.b ?? "Left"}{p.b_marks !== null && ` (${p.b_marks})`}</span>
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </section>
      )}

      <details className="card" open={t.status === "published"}>
        <summary className="cursor-pointer min-h-11 content-center font-semibold">Rules</summary>
        <ul className="list-disc pl-5 space-y-1">{rules(t).map((r) => <li key={r}>{r}</li>)}</ul>
        {t.notes && <p className="mt-2 whitespace-pre-wrap">{t.notes}</p>}
      </details>

      {t.registered && t.status !== "published" && (
        <details className="card">
          <summary className="cursor-pointer min-h-11 content-center font-semibold">Report an integrity problem</summary>
          <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); run(async () => { await rpc("report_tournament", { p_id: id, p_note: note }); setNote(""); }); }}>
            <textarea className="input" rows={3} required minLength={5} maxLength={500} aria-label="What happened" placeholder="What happened?" value={note} onChange={(e) => setNote(e.target.value)} />
            <button className="btn" disabled={busy}>Send report</button>
          </form>
          {t.disputes.map((d) => <p key={d.at} className="muted mt-2">“{d.note}” · {d.status}{d.reply && ` · ${d.reply}`}</p>)}
        </details>
      )}
      {isOver(t.status) && <Link href="/tournaments" className="btn w-full">More tournaments</Link>}
    </>
  );
}

function FromUrl() {
  const id = useSearchParams().get("id");
  return id ? <Detail key={id} id={id} /> : <p className="error">No tournament selected.</p>;
}

export default function Page() {
  return <Shell><Suspense><FromUrl /></Suspense></Shell>;
}
