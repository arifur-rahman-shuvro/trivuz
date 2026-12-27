"use client";
import Art from "@/ui/Art";
import CountUp from "@/ui/CountUp";
import Icon from "@/ui/Icon";
import Skeleton from "@/ui/Skeleton";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import WeakTopics from "@/ui/WeakTopics";
import Shell from "@/shell/Shell";
import Rich from "@/ui/Rich";
import { rpc } from "@/lib/supabase";
import { chapterLabel } from "@/lib/curriculum";
import { stat } from "@/lib/stats";
import { summarize, type Rev } from "@/lib/revision";
import { subjectTopics, useBank } from "@/lib/useBank";

function Revise() {
  const router = useRouter();
  const { data, error } = useBank();
  const [rows, setRows] = useState<Rev[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState("");
  useEffect(() => { rpc<Rev[]>("my_revision").then(setRows, (e) => setFailed(e.message)); }, []);

  if (!data || !rows) return error || failed ? <p className="error">{error || failed}</p> : <Skeleton />;
  const all = data.tree.flatMap(subjectTopics);
  const s = stat(data.counts, all);
  const sum = summarize(rows);

  async function open(fn: () => Promise<string>) {
    setBusy(true);
    setFailed("");
    try {
      router.push(`/session?id=${await fn()}`);
    } catch (e) {
      setFailed((e as Error).message);
      setBusy(false);
    }
  }
  const revise = (kind: string, topics: string[] | null = null) => open(() => rpc<string>("create_revision_session", { p_kind: kind, p_topics: topics, p_count: kind === "due" ? 30 : 20 }));

  const chapters = data.tree.flatMap((su) => su.chapters.map((c) => {
    const topics = c.topics.map((t) => ({ ...t, list: rows.filter((r) => r.topic_id === t.id) })).filter((t) => t.list.length);
    const list = topics.flatMap((t) => t.list);
    return { id: c.id, name: `${su.level} · ${su.name} · ${chapterLabel(c)}`, topics, list };
  })).filter((c) => c.list.length);
  const line = (list: Rev[]) => `${summarize(list).due} due · ${list.filter((r) => r.state === "mastered").length}/${list.length} mastered`;

  return (
    <>
      <h1 className="text-2xl font-bold">Revision</h1>
      {failed && <p className="error" role="alert">{failed}</p>}

      <section className="card space-y-2">
        <h2 className="font-semibold">Due today</h2>
        {!sum.due && <Art kind="done" />}
        <div className="text-3xl font-bold"><CountUp to={sum.due} /></div>
        <p className="muted">{sum.week} due in the next 7 days.</p>
        {sum.due > 30 && <p>Start with 30. The oldest come first and the rest can wait; a backlog is normal after a break.</p>}
        <button className="btn btn-primary w-full" disabled={busy || !sum.due} onClick={() => revise("due")}>{sum.due > 30 ? "Revise 30 now" : "Start today’s revision"}</button>
      </section>

      <div className="grid grid-cols-3 gap-3">
        {([["Learning", sum.states.learning], ["Reviewing", sum.states.reviewing], ["Mastered", sum.states.mastered]] as const).map(([k, v]) => (
          <div key={k} className="card"><div className="muted">{k}</div><div className="text-2xl font-bold">{v}</div></div>
        ))}
      </div>
      <details className="muted">
        <summary className="cursor-pointer min-h-11 content-center">How is this scheduled?</summary>
        A question joins when you get it wrong or mark it as a guess. Each later day you answer it correctly, the wait grows: 1, 3, 7, 14, then 30 days.
        A wrong answer starts again. “Unsure” or “Guess” halves the wait, and a guess does not count. Two such days means Reviewing; four means Mastered.
      </details>

      <div className="grid grid-cols-2 gap-3">
        <button className="btn" disabled={busy || !rows.length} onClick={() => revise("all")}>All mistakes ({rows.length})</button>
        <button className="btn" disabled={busy || !sum.repeated} onClick={() => revise("repeated")}>Repeated ({sum.repeated})</button>
        <button className="btn" disabled={busy || !sum.hard} onClick={() => revise("hard")}>Difficult ({sum.hard})</button>
        <button className="btn" disabled={busy || !s.bookmarked} onClick={() => open(() => rpc<string>("create_session", { p_topics: all, p_filter: "bookmarked", p_difficulty: ["easy", "medium", "hard"], p_count: 20, p_mode: "tutor" }))}>Bookmarks ({s.bookmarked})</button>
      </div>
      <Link href="/revise/notebook" className="btn w-full">Open mistake notebook</Link>

      {sum.upcoming.length > 0 && (
        <section className="card">
          <h2 className="font-semibold mb-2">Next 14 days</h2>
          <ol className="grid grid-cols-7 gap-1 text-center">
            {sum.upcoming.map((d) => (
              <li key={d.day} className={`rounded-lg py-1 border ${d.count ? "chip-on" : ""}`} style={d.count ? undefined : { borderColor: "var(--line)" }} aria-label={`${d.day}: ${d.count} questions`}>
                <div className="muted">{new Date(d.day + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</div>
                <b>{d.count}</b>
              </li>
            ))}
          </ol>
        </section>
      )}

      <WeakTopics busy={busy} onPractise={(topic) => open(() => rpc<string>("create_session", { p_topics: [topic], p_filter: "all", p_difficulty: ["easy", "medium", "hard"], p_count: 10, p_mode: "tutor" }))} />

      <History />

      <section className="card space-y-1">
        <h2 className="font-semibold">By chapter and topic</h2>
        {!chapters.length && <p className="muted empty">Nothing here yet. Questions appear after you get one wrong or mark it as a guess.</p>}
        {chapters.map((c) => (
          <details key={c.id} className="border-t pt-1" style={{ borderColor: "var(--line)" }}>
            <summary className="cursor-pointer min-h-11">{c.name}<span className="muted block">{line(c.list)}</span></summary>
            <button className="btn w-full my-1" disabled={busy} onClick={() => revise("all", c.topics.map((t) => t.id))}>Practise this chapter</button>
            {c.topics.map((t) => (
              <div key={t.id} className="flex items-center gap-3 py-1">
                <div className="flex-1">{t.name}<div className="muted">{line(t.list)}</div></div>
                <button className="btn" disabled={busy} onClick={() => revise("all", [t.id])}>Practise</button>
              </div>
            ))}
          </details>
        ))}
      </section>
    </>
  );
}

type Done = { at: string; ok: boolean; stem: string };

/** Loaded only when opened. */
function History() {
  const [rows, setRows] = useState<Done[] | null>(null);
  return (
    <details className="card" onToggle={(e) => { if (e.currentTarget.open && !rows) rpc<Done[]>("revision_history").then(setRows, () => setRows([])); }}>
      <summary className="cursor-pointer min-h-11 content-center font-semibold">Revision history</summary>
      {!rows && <Skeleton />}
      {rows?.length === 0 && <p className="muted">Questions you get wrong and try again will be listed here.</p>}
      <ul>
        {rows?.map((r, i) => (
          <li key={i} className="flex gap-2 py-1 border-t" style={{ borderColor: "var(--line)" }}>
            <span aria-label={r.ok ? "Correct" : "Wrong"} className={r.ok ? "success" : "error"}><Icon name={r.ok ? "check" : "cross"} /></span>
            <span className="flex-1 min-w-0"><Rich text={r.stem} /><span className="muted block text-xs">{new Date(r.at).toLocaleString()}</span></span>
          </li>
        ))}
      </ul>
    </details>
  );
}

export default function Page() {
  return <Shell><Revise /></Shell>;
}
