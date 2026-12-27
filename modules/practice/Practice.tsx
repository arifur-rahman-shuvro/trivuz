"use client";
import Skeleton from "@/ui/Skeleton";
import Link from "next/link";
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

function Practice() {
  const router = useRouter();
  const me = useMe();
  const [everySubject, setEverySubject] = useState(false);
  const [tree, setTree] = useState<Subject[] | null>(null);
  const [counts, setCounts] = useState<Count[]>([]);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [mode, setMode] = useState<"tutor" | "timed">("tutor");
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
  // There is room beside the quick starts on a large screen, so the builder starts open there.
  const [startOpen] = useState(() => typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches);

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
  const box = (ids: string[], label: string) => (
    <label className="flex items-center gap-2 min-h-11 flex-1 cursor-pointer">
      <input type="checkbox" checked={ids.length > 0 && ids.every((id) => picked.has(id))} disabled={!ids.length} onChange={() => toggle(ids)} />
      <span className="flex-1">{label}</span>
      <span className="muted">{sum(ids)}</span>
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
  const everything = subjects?.flatMap(subjectTopics) ?? [];
  const bank = counts.filter((c) => everything.includes(c.topic_id)).reduce((n, c) => n + c.total, 0);
  const create = (topics: string[], f: string, levels: string[], n: number, m: string, extra: { p_boards?: string[]; p_years?: number[]; p_subtopics?: string[]; p_types?: string[]; p_order?: "oldest" } = {}) =>
    open(() => rpc<string>("create_session", { p_topics: topics, p_filter: f, p_difficulty: levels, p_count: n, p_mode: m, ...extra }));
  const allBoards = [...new Set(counts.flatMap((c) => (c.board ? [c.board] : [])))].sort();
  const allYears = [...new Set(counts.flatMap((c) => (c.year ? [c.year] : [])))].sort((a, b) => b - a);
  const chips = <T extends string | number>(title: string, all: T[], on: T[], set: (v: T[]) => void) => all.length > 0 && (
    <div>
      <h2 className="font-semibold mb-1">{title} <span className="muted">(none selected means any)</span></h2>
      <div className="flex flex-wrap gap-2">
        {all.map((v) => <button key={v} className={`btn ${on.includes(v) ? "chip-on" : ""}`} aria-pressed={on.includes(v)} onClick={() => set(on.includes(v) ? on.filter((x) => x !== v) : [...on, v])}>{v}</button>)}
      </div>
    </div>
  );

  return (
    <>
      <h1 className="wide-main text-2xl font-bold">Practice</h1>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="split"><div className="col">
      <section className="card card-hero space-y-2">
        <h2 className="font-semibold text-lg">10-minute mission</h2>
        <p>Your due revision, weak topics and a few new questions.</p>
        <button className="btn btn-primary w-full" disabled={busy || !bank} onClick={() => open(() => rpc<string>("start_mission"))}>Start mission</button>
      </section>
      <div className="grid grid-cols-3 gap-2">
        <button className="btn !px-1" disabled={busy || !bank} onClick={() => create(everything, "all", LEVELS, 10, "tutor")}>Quick 10</button>
        <button className="btn !px-1" disabled={busy || !bank} onClick={() => open(() => rpc<string>("start_daily_challenge"))}>Daily challenge</button>
        <Link href="/exams" className="btn !px-1 text-center">Mock exams</Link>
      </div>
      {[...new Set(subjects?.map((s) => s.level))].map((level) => {
        const ids = subjects!.filter((s) => s.level === level).flatMap(subjectTopics);
        return (
          <button key={level} className="btn w-full" disabled={busy || !counts.some((c) => ids.includes(c.topic_id))} onClick={() => create(ids, "all", LEVELS, 50, "timed")}>
            Full {level} syllabus · 50 questions, timed
          </button>
        );
      })}
      </div><div className="col">
      <details open={startOpen}>
      <summary className="cursor-pointer min-h-11 content-center font-semibold text-lg">Build your own test</summary>
      <div className="space-y-3 pt-2">
      <section className="card space-y-3">
        <div>
          <h2 className="font-semibold mb-1">Mode</h2>
          <div className="flex gap-2">
            {(["tutor", "timed"] as const).map((m) => (
              <button key={m} className={`btn flex-1 ${mode === m ? "chip-on" : ""}`} aria-pressed={mode === m} onClick={() => setMode(m)}>{m === "tutor" ? "Tutor" : "Timed"}</button>
            ))}
          </div>
          <p className="muted">{mode === "tutor" ? "Answer and explanation after each question." : "1 minute per question. Answers shown after you finish."}</p>
        </div>
        <div>
          <h2 className="font-semibold mb-1">Questions</h2>
          <div className="flex flex-wrap gap-2">
            {FILTERS.map(([v, l]) => <button key={v} className={`btn ${filter === v ? "chip-on" : ""}`} aria-pressed={filter === v} onClick={() => setFilter(v)}>{l}</button>)}
          </div>
        </div>
        <div>
          <h2 className="font-semibold mb-1">Difficulty</h2>
          <div className="flex gap-4">
            {LEVELS.map((d) => (
              <label key={d} className="flex items-center gap-2 min-h-11 capitalize">
                <input type="checkbox" checked={difficulty.includes(d)} onChange={() => setDifficulty(difficulty.includes(d) ? difficulty.filter((x) => x !== d) : [...difficulty, d])} />{d}
              </label>
            ))}
          </div>
        </div>
        <details>
          <summary className="cursor-pointer min-h-11 content-center font-semibold">More filters</summary>
          <div className="space-y-3 pt-1">
            <div>
              <h2 className="font-semibold mb-1">Question type <span className="muted">(none selected means any)</span></h2>
              <div className="flex flex-wrap gap-2">
                {TYPES.map(([v, l]) => <button key={v} className={`btn ${types.includes(v) ? "chip-on" : ""}`} aria-pressed={types.includes(v)} onClick={() => setTypes(types.includes(v) ? types.filter((x) => x !== v) : [...types, v])}>{l}</button>)}
              </div>
            </div>
            <label className="flex items-center gap-2 min-h-11 cursor-pointer"><input type="checkbox" checked={ordered} onChange={(e) => setOrdered(e.target.checked)} />Keep the question bank&apos;s order (not shuffled)</label>
        {chips("Board", allBoards, boards, setBoards)}
        {chips("Year", allYears, years, setYears)}
          </div>
        </details>
      </section>

      <section className="card">
        <h2 className="font-semibold">Subjects, chapters and topics</h2>
        {current && current.length > mySubjects(current, me).length && (
          <label className="flex items-center gap-2 min-h-11"><input type="checkbox" checked={everySubject} onChange={(e) => narrow(() => setEverySubject(e.target.checked))} />Show all subjects</label>
        )}
        {hasPapers && (
          <div className="flex gap-2 my-1" role="group" aria-label="Paper">
            {[[0, "Both papers"], [1, "Paper 1"], [2, "Paper 2"]].map(([v, l]) => <button key={v} className={`btn flex-1 !px-1 ${paper === v ? "chip-on" : ""}`} aria-pressed={paper === v} onClick={() => narrow(() => setPaper(v as number))}>{l}</button>)}
          </div>
        )}
        {current?.some((s) => s.chapters.some((c) => c.in_syllabus === false)) && (
          <label className="flex items-center gap-2 min-h-11"><input type="checkbox" checked={syllabus} onChange={(e) => narrow(() => setSyllabus(e.target.checked))} />Board syllabus chapters only</label>
        )}
        {!tree && !error && <Skeleton />}
        {tree?.length === 0 && <p className="muted empty">No subjects yet. An admin needs to add them.</p>}
        {subjects?.map((s) => (
          <div key={s.id} className="border-t mt-2 pt-1" style={{ borderColor: "var(--line)" }}>
            <div className="flex font-semibold">{box(s.chapters.flatMap((c) => c.topics.map((t) => t.id)), `${s.level} · ${s.name}`)}</div>
            {s.chapters.map((c) => (
              <details key={c.id} className="pl-5">
                <summary className="cursor-pointer">
                  <span className="inline-flex w-[calc(100%-1.5rem)] align-middle">{box(c.topics.map((t) => t.id), chapterLabel(c))}</span>
                </summary>
                <div className="pl-6">{c.topics.map((t) => (
                  <div key={t.id}>
                    <div className="flex">{box([t.id], t.name)}</div>
                    {t.subtopics?.map((x) => (
                      <label key={x.id} className="flex items-center gap-2 min-h-11 pl-6 cursor-pointer">
                        <input type="checkbox" checked={picked.has(t.id) || subs.has(x.id)} disabled={picked.has(t.id) || !inSubs(x.id)} onChange={() => { const next = new Set(subs); if (!next.delete(x.id)) next.add(x.id); setSubs(next); }} />
                        <span className="flex-1">{x.name}</span><span className="muted">{inSubs(x.id)}</span>
                      </label>
                    ))}
                  </div>
                ))}</div>
              </details>
            ))}
          </div>
        ))}
      </section>

      <section className="card space-y-2">
        <label className="block">Number of questions (up to 100)
          <input className="input" type="number" min={1} max={100} value={count} onChange={(e) => setCount(Number(e.target.value))} />
        </label>
        <p className="muted">{types.length ? "Up to " : ""}{available} available in your selection.</p>
        <button className="btn btn-primary w-full" disabled={busy || !available || !difficulty.length || count < 1} onClick={() => create([...picked], filter, difficulty, Math.min(100, Math.max(1, count)), mode,
          { ...(boards.length && { p_boards: boards }), ...(years.length && { p_years: years }), ...(loose.length && { p_subtopics: loose }), ...(types.length && { p_types: types }), ...(ordered && { p_order: "oldest" as const }) })}>Start test</button>
      </section>
      </div>
      </details>
      </div></div>
    </>
  );
}

export default function Page() {
  return <Shell><Practice /></Shell>;
}
