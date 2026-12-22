"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Shell from "@/components/Shell";
import { rpc } from "@/lib/supabase";
import { chapterLabel, loadTree, type Subject } from "@/lib/curriculum";

type Count = { topic_id: string; difficulty: string; total: number; unused: number; incorrect: number; bookmarked: number };
const FILTERS = [["all", "All"], ["unused", "Unused"], ["incorrect", "Incorrect"], ["bookmarked", "Bookmarked"]] as const;
const LEVELS = ["easy", "medium", "hard"];

function QBank() {
  const router = useRouter();
  const [tree, setTree] = useState<Subject[] | null>(null);
  const [counts, setCounts] = useState<Count[]>([]);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [mode, setMode] = useState<"tutor" | "timed">("tutor");
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>("all");
  const [difficulty, setDifficulty] = useState(LEVELS);
  const [count, setCount] = useState(20);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([loadTree(), rpc<Count[]>("qbank_counts")]).then(([t, c]) => { setTree(t); setCounts(c); }, (e) => setError(e.message));
  }, []);

  const field = filter === "all" ? "total" : filter;
  const sum = (ids: string[]) => counts.filter((c) => ids.includes(c.topic_id) && difficulty.includes(c.difficulty)).reduce((n, c) => n + c[field], 0);
  const available = sum([...picked]);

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

  async function start() {
    setBusy(true);
    setError("");
    try {
      const id = await rpc<string>("create_session", { p_topics: [...picked], p_filter: filter, p_difficulty: difficulty, p_count: Math.min(100, Math.max(1, count)), p_mode: mode });
      router.push(`/session?id=${id}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <>
      <h1 className="text-2xl font-bold">Create test</h1>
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
      </section>

      <section className="card">
        <h2 className="font-semibold">Subjects, chapters and topics</h2>
        {!tree && !error && <p className="muted">Loading…</p>}
        {tree?.length === 0 && <p className="muted">No subjects yet. An admin needs to add them.</p>}
        {tree?.map((s) => (
          <div key={s.id} className="border-t mt-2 pt-1" style={{ borderColor: "var(--line)" }}>
            <div className="flex font-semibold">{box(s.chapters.flatMap((c) => c.topics.map((t) => t.id)), `${s.level} · ${s.name}`)}</div>
            {s.chapters.map((c) => (
              <details key={c.id} className="pl-5">
                <summary className="cursor-pointer">
                  <span className="inline-flex w-[calc(100%-1.5rem)] align-middle">{box(c.topics.map((t) => t.id), chapterLabel(c))}</span>
                </summary>
                <div className="pl-6">{c.topics.map((t) => <div key={t.id} className="flex">{box([t.id], t.name)}</div>)}</div>
              </details>
            ))}
          </div>
        ))}
      </section>

      <section className="card space-y-2">
        <label className="block">Number of questions (up to 100)
          <input className="input" type="number" min={1} max={100} value={count} onChange={(e) => setCount(Number(e.target.value))} />
        </label>
        <p className="muted">{available} available in your selection.</p>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn btn-primary w-full" disabled={busy || !available || !difficulty.length || count < 1} onClick={start}>Start test</button>
      </section>
    </>
  );
}

export default function Page() {
  return <Shell><QBank /></Shell>;
}
