"use client";
import Skeleton from "@/ui/Skeleton";
import Link from "next/link";
import ExamIcon from "@/ui/ExamIcon";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Shell, { useMe } from "@/shell/Shell";
import { mySubjects } from "@/lib/profile";
import { rpc } from "@/lib/supabase";
import { chapterLabel, loadTree, type Subject } from "@/lib/curriculum";
import { subjectTopics } from "@/lib/useBank";
import type { Count } from "@/lib/stats";

const FILTERS = [["all", "All"], ["unused", "Unused"], ["attempted", "Attempted"], ["incorrect", "Incorrect"], ["bookmarked", "Bookmarked"]] as const;
const LEVELS = ["easy", "medium", "hard"];
const TYPES = [["single", "Single answer"], ["statements", "Statements (i, ii, iii)"], ["passage", "Passage based"]] as const;

function Builder() {
  const router = useRouter();
  const me = useMe();
  const [everySubject, setEverySubject] = useState(false);
  const [tree, setTree] = useState<Subject[] | null>(null);
  const [counts, setCounts] = useState<Count[]>([]);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [mode, setMode] = useState<"tutor" | "timed">(() => (new URLSearchParams(window.location.search).get("mode") === "timed" ? "timed" : "tutor"));
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>("all");
  const [difficulty, setDifficulty] = useState(LEVELS);
  const [count, setCount] = useState(20);
  const [boards, setBoards] = useState<string[]>([]);
  const [years, setYears] = useState<number[]>([]);
  const [types, setTypes] = useState<string[]>([]);
  const [ordered, setOrdered] = useState(false);
  const [error, setError] = useState("");
  const [paper, setPaper] = useState(0);
  const [syllabus, setSyllabus] = useState(false);
  const [subs, setSubs] = useState<Set<string>>(new Set());
  const [subCounts, setSubCounts] = useState<{ subtopic_id: string; total: number }[]>([]);
  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState(false);
  const [opened, setOpened] = useState<Set<string>>(new Set());

  useEffect(() => {
    Promise.all([loadTree(), rpc<Count[]>("qbank_counts")]).then(([t, c]) => { setTree(t); setCounts(c); }, (e) => setError(e.message));
    rpc<{ subtopic_id: string; total: number }[]>("subtopic_counts").then(setSubCounts, () => {});
  }, []);

  const amount = (c: Count) => (filter === "all" ? c.total : filter === "attempted" ? c.total - c.unused : c[filter]);
  const sum = (ids: string[]) => counts.filter((c) => ids.includes(c.topic_id) && difficulty.includes(c.difficulty)
    && (!boards.length || boards.includes(c.board ?? "")) && (!years.length || years.includes(c.year ?? 0))).reduce((n, c) => n + amount(c), 0);
  const inSubs = (id: string) => subCounts.find((c) => c.subtopic_id === id)?.total ?? 0;
  // Subtopics inside a ticked topic are already counted by the topic.
  const loose = (tree ?? []).flatMap((s) => s.chapters.flatMap((c) => c.topics.filter((t) => !picked.has(t.id)).flatMap((t) => (t.subtopics ?? []).filter((x) => subs.has(x.id)).map((x) => x.id))));
  const available = sum([...picked]) + loose.reduce((n, id) => n + inSubs(id), 0);

  function toggle(ids: string[]) {
    const next = new Set(picked);
    const all = ids.every((id) => next.has(id));
    ids.forEach((id) => (all ? next.delete(id) : next.add(id)));
    setPicked(next);
  }
  const flip = (id: string) => { const next = new Set(opened); if (!next.delete(id)) next.add(id); setOpened(next); };
  const box = (ids: string[], label: string) => (
    <label className="cx-check">
      <input type="checkbox" checked={ids.length > 0 && ids.every((id) => picked.has(id))} disabled={!ids.length} onChange={() => toggle(ids)} />
      <span>{label}</span>
      <b>{sum(ids)}</b>
    </label>
  );

  async function open(fn: () => Promise<string>) {
    setBusy(true);
    setError("");
    try {
      router.push(`/session?id=${await fn()}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  const current = tree?.filter((s) => !s.archived);
  const subjects = current && (everySubject ? current : mySubjects(current, me)).map((s) => ({ ...s, chapters: s.chapters.filter((c) => (!paper || c.paper === paper) && (!syllabus || c.in_syllabus !== false)) }));
  const hasPapers = current?.some((s) => s.chapters.some((c) => c.paper));
  const narrow = (patch: () => void) => { patch(); setPicked(new Set()); setSubs(new Set()); };
  const create = (topics: string[], f: string, levels: string[], n: number, m: string, extra: { p_boards?: string[]; p_years?: number[]; p_subtopics?: string[]; p_types?: string[]; p_order?: "oldest" } = {}) =>
    open(() => rpc<string>("create_session", { p_topics: topics, p_filter: f, p_difficulty: levels, p_count: n, p_mode: m, ...extra }));
  const allBoards = [...new Set(counts.flatMap((c) => (c.board ? [c.board] : [])))].sort();
  const allYears = [...new Set(counts.flatMap((c) => (c.year ? [c.year] : [])))].sort((a, b) => b - a);
  const chips = <T extends string | number>(title: string, all: T[], on: T[], set: (v: T[]) => void) => all.length > 0 && (
    <div>
      <h3>{title} <span>(none selected means any)</span></h3>
      <div className="cx-wrap">
        {all.map((v) => <button key={v} type="button" className="cx-pill" aria-pressed={on.includes(v)} onClick={() => set(on.includes(v) ? on.filter((x) => x !== v) : [...on, v])}>{v}</button>)}
      </div>
    </div>
  );

  const allSubjects = () => {
    setEverySubject(true);
    setOpened(new Set((current ?? []).flatMap((s) => s.chapters.map((c) => c.id))));
  };

  return (
    <div className="cx">
      <header className="cx-hero">
        <Link href="/practice" aria-label="Back" className="cx-round"><ExamIcon name="back" size={24} /></Link>
        <div>
          <h1>Custom Exam</h1>
          <p>Create your own exam<br />with your preferred settings!</p>
        </div>
        <img className="cx-leaf-a" src="/practice/leaf-cluster.webp" alt="" aria-hidden="true" />
        <img className="cx-leaf-b" src="/practice/leaf-sprig.webp" alt="" aria-hidden="true" />
        <img className="cx-art" src="/practice/clipboard.webp" alt="" aria-hidden="true" />
      </header>
      {error && <p className="error" role="alert">{error}</p>}

      <section className="cx-card" aria-label="Mode">
        <h2><img src="/practice/i-gear.webp" alt="" aria-hidden="true" />Mode</h2>
        <div className="cx-modes">
          {(["tutor", "timed"] as const).map((m) => (
            <button key={m} type="button" className="cx-pill cx-mode" aria-pressed={mode === m} onClick={() => setMode(m)}>
              <ExamIcon name={m === "tutor" ? "book" : "clock"} />{m === "tutor" ? "Normal Practice" : "Timed Practice"}
            </button>
          ))}
        </div>
        <p className="cx-info" aria-live="polite"><i aria-hidden="true">i</i>{mode === "tutor" ? "Answer and explain after each question." : "1 minute per question. Answers shown after you finish."}</p>
      </section>

      <section className="cx-card" aria-label="Questions and difficulty">
        <h2><i className="cx-q" aria-hidden="true">?</i>Questions</h2>
        <div className="cx-wrap">
          {FILTERS.map(([v, l]) => (
            <button key={v} type="button" className="cx-pill" data-k={v} aria-pressed={filter === v} onClick={() => setFilter(v)}>
              {v === "unused" && <ExamIcon name="redo" />}{v === "attempted" && <ExamIcon name="tick" />}{v === "incorrect" && <ExamIcon name="close" />}{v === "bookmarked" && <img src="/practice/i-star.webp" alt="" />}{l}
            </button>
          ))}
        </div>
        <h2><img src="/practice/i-bars.webp" alt="" aria-hidden="true" />Difficulty</h2>
        <div className="cx-levels">
          {LEVELS.map((d) => (
            <button key={d} type="button" className="cx-pill" aria-pressed={difficulty.includes(d)} onClick={() => setDifficulty(difficulty.includes(d) ? difficulty.filter((x) => x !== d) : [...difficulty, d])}>
              <img src={`/exam/${d}.webp`} alt="" />{d[0].toUpperCase() + d.slice(1)}
            </button>
          ))}
        </div>
        <button type="button" className="cx-more" aria-expanded={more} onClick={() => setMore(!more)}><i aria-hidden="true"><ExamIcon name={more ? "minus" : "plus"} /></i>More filters</button>
        {more && (
          <div className="cx-extra">
            <label className="cx-number">Number of questions (up to 100)
              <input type="number" min={1} max={100} value={count} onChange={(e) => setCount(Number(e.target.value))} />
            </label>
            <div className="cx-wrap">
              {[10, 20, 30, 50, 100].map((n) => <button key={n} type="button" className="cx-pill" aria-pressed={count === n} onClick={() => setCount(n)}>{n}</button>)}
            </div>
            <div>
              <h3>Question type <span>(none selected means any)</span></h3>
              <div className="cx-wrap">
                {TYPES.map(([v, l]) => <button key={v} type="button" className="cx-pill" aria-pressed={types.includes(v)} onClick={() => setTypes(types.includes(v) ? types.filter((x) => x !== v) : [...types, v])}>{l}</button>)}
              </div>
            </div>
            <label className="cx-check"><input type="checkbox" checked={ordered} onChange={(e) => setOrdered(e.target.checked)} /><span>Keep the question bank&apos;s order (not shuffled)</span></label>
            {chips("Board", allBoards, boards, setBoards)}
            {chips("Year", allYears, years, setYears)}
            {current && current.length > mySubjects(current, me).length && (
              <label className="cx-check"><input type="checkbox" checked={everySubject} onChange={(e) => narrow(() => setEverySubject(e.target.checked))} /><span>Show all subjects</span></label>
            )}
            {hasPapers && (
              <div className="cx-wrap" role="group" aria-label="Paper">
                {[[0, "Both papers"], [1, "Paper 1"], [2, "Paper 2"]].map(([v, l]) => <button key={v} type="button" className="cx-pill" aria-pressed={paper === v} onClick={() => narrow(() => setPaper(v as number))}>{l}</button>)}
              </div>
            )}
            {current?.some((s) => s.chapters.some((c) => c.in_syllabus === false)) && (
              <label className="cx-check"><input type="checkbox" checked={syllabus} onChange={(e) => narrow(() => setSyllabus(e.target.checked))} /><span>Board syllabus chapters only</span></label>
            )}
          </div>
        )}
      </section>

      <section className="cx-card cx-subjects" aria-label="Subjects, chapters and topics">
        <div className="cx-head">
          <h2><img src="/exam/cap.webp" alt="" aria-hidden="true" />Subjects, chapters and topics</h2>
          <button type="button" className="cx-explore" onClick={allSubjects}>Explore All <ExamIcon name="next" size={18} /></button>
        </div>
        {!tree && !error && <Skeleton />}
        {tree?.length === 0 && <p className="muted empty">No subjects yet. An admin needs to add them.</p>}
        {subjects?.map((s) => (
          <div key={s.id} className="cx-subject">
            {box(s.chapters.flatMap((c) => c.topics.map((t) => t.id)), `${s.level} · ${s.name}`)}
            {s.chapters.map((c) => (
              <div key={c.id} className="cx-chapter">
                <div>
                  <button type="button" className="cx-plus" aria-expanded={opened.has(c.id)} aria-label={`Topics of ${c.name}`} onClick={() => flip(c.id)}><ExamIcon name={opened.has(c.id) ? "minus" : "plus"} size={18} /></button>
                  {box(c.topics.map((t) => t.id), chapterLabel(c))}
                </div>
                {opened.has(c.id) && (
                  <div className="cx-topics">{c.topics.map((t) => (
                    <div key={t.id}>
                      {box([t.id], t.name)}
                      {t.subtopics?.map((x) => (
                        <label key={x.id} className="cx-check cx-sub">
                          <input type="checkbox" checked={picked.has(t.id) || subs.has(x.id)} disabled={picked.has(t.id) || !inSubs(x.id)} onChange={() => { const next = new Set(subs); if (!next.delete(x.id)) next.add(x.id); setSubs(next); }} />
                          <span>{x.name}</span><b>{inSubs(x.id)}</b>
                        </label>
                      ))}
                    </div>
                  ))}</div>
                )}
              </div>
            ))}
          </div>
        ))}
      </section>

      <button type="button" className="cx-start" aria-busy={busy} disabled={busy || !available || !difficulty.length || count < 1} onClick={() => create([...picked], filter, difficulty, Math.min(100, Math.max(1, count)), mode,
        { ...(boards.length && { p_boards: boards }), ...(years.length && { p_years: years }), ...(loose.length && { p_subtopics: loose }), ...(types.length && { p_types: types }), ...(ordered && { p_order: "oldest" as const }) })}>
        <ExamIcon name="play" fill />Start Custom Exam<ExamIcon name="next" />
      </button>
      <p className="cx-count" aria-live="polite">{available ? `${Math.min(count, available)} of ${types.length ? "up to " : ""}${available} available questions` : "Tick a subject, chapter or topic to start."}</p>
    </div>
  );
}

export default function Page() {
  return <Shell><Builder /></Shell>;
}
