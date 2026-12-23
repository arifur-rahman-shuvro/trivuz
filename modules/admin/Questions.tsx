"use client";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Shell from "@/shell/Shell";
import AdminTabs from "./AdminTabs";
import Rich from "@/ui/Rich";
import TopicPicker, { findPath } from "./TopicPicker";
import { loadTree, type Subject } from "@/lib/curriculum";
import { rpc, supabase } from "@/lib/supabase";

type Version = { stem: string; stimulus: string | null; statements: string[]; options: string[]; correct: number; explanation: string | null; option_explanations: string[]; difficulty: string; source: string | null; board: string | null; year: number | null };
type Row = { id: string; status: string; group_id: string | null; v: Version };
const L = "ABCDEF";

function Questions() {
  const [tree, setTree] = useState<Subject[]>([]);
  const params = useSearchParams();
  const [topic, setTopic] = useState(params.get("topic") ?? "");
  const [search, setSearch] = useState(params.get("q") ?? "");
  const [rows, setRows] = useState<Row[]>([]);
  const [editing, setEditing] = useState<{ id: string; json: string } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { loadTree().then(setTree, (e) => setError(e.message)); }, []);

  const load = useCallback(async () => {
    let query = supabase.from("questions").select("id,status,group_id,v:question_versions!questions_current_version_id_fkey(*)");
    if (topic) query = query.eq("topic_id", topic);
    const { data, error } = await query.order("created_at", { ascending: false }).limit(500);
    if (error) setError(error.message);
    else setRows(data as unknown as Row[]);
  }, [topic]);
  useEffect(() => { load(); }, [load]);

  async function setStatus(id: string, status: string) {
    const { error } = await supabase.from("questions").update({ status }).eq("id", id);
    setError(error?.message ?? "");
    load();
  }
  async function save() {
    try {
      await rpc("admin_update_question", { p_question: editing!.id, p_item: JSON.parse(editing!.json) });
      setEditing(null);
      setError("");
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  const needle = search.trim().toLowerCase();
  const shown = needle ? rows.filter((r) => [r.id, r.v.stem, r.v.stimulus, ...r.v.options, ...r.v.statements].join("\n").toLowerCase().includes(needle)) : rows;
  const asJson = ({ v }: Row) => JSON.stringify({ stimulus: v.stimulus ?? "", question: v.stem, statements: v.statements, options: v.options, answer: L[v.correct], explanation: v.explanation ?? "", option_explanations: v.option_explanations, difficulty: v.difficulty, source: v.source ?? "", board: v.board ?? "", year: v.year ?? "" }, null, 2);

  /** Saves the chosen topic in the same shape that "Add questions" accepts. */
  function download() {
    const path = findPath(tree, topic)!;
    const questions = rows.filter((r) => r.status !== "archived").reverse().map((r) => ({ ...JSON.parse(asJson(r)), ...(r.group_id && { group: r.group_id }) }));
    const url = URL.createObjectURL(new Blob([JSON.stringify({ ...path, questions }, null, 2)], { type: "application/json" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `${path.subject} ${path.topic}.json` });
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <AdminTabs />
      <h1 className="text-2xl font-bold">Questions</h1>
      <TopicPicker tree={tree} value={topic} onChange={(v) => { setTopic(v); setEditing(null); }} />
      {error && <p className="error" role="alert">{error}</p>}
      <input className="input" type="search" placeholder="Search question or option text" aria-label="Search questions" value={search} onChange={(e) => setSearch(e.target.value)} />
      <p className="muted">{shown.length} questions{!topic && " (searching the latest 500)"}</p>
      {topic && rows.length > 0 && <button className="btn" onClick={download}>Download this topic (JSON)</button>}
      {shown.map((r) => (
        <article key={r.id} className="card space-y-2">
          <p className="muted">{[r.status, r.v.difficulty, r.v.board, r.v.year].filter(Boolean).join(" · ")}</p>
          {r.v.stimulus && <p><Rich text={r.v.stimulus} /></p>}
          <p className="font-medium"><Rich text={r.v.stem} /></p>
          {r.v.statements.map((s, i) => <p key={i}>{["i", "ii", "iii", "iv", "v", "vi"][i]}. <Rich text={s} /></p>)}
          <ul>{r.v.options.map((o, i) => <li key={i}>{L[i]}. <Rich text={o} /> {i === r.v.correct && <b>✓</b>}</li>)}</ul>
          {editing?.id === r.id ? (
            <>
              <textarea className="input font-mono text-sm" rows={14} value={editing.json} onChange={(e) => setEditing({ id: r.id, json: e.target.value })} aria-label="Edit question JSON" />
              <div className="flex gap-2"><button className="btn btn-primary" onClick={save}>Save new version</button><button className="btn" onClick={() => setEditing(null)}>Cancel</button></div>
            </>
          ) : (
            <div className="flex gap-2 flex-wrap">
              <button className="btn" onClick={() => setEditing({ id: r.id, json: asJson(r) })}>Edit</button>
              {r.status !== "published" && <button className="btn" onClick={() => setStatus(r.id, "published")}>Publish</button>}
              {r.status === "published" && <button className="btn" onClick={() => setStatus(r.id, "draft")}>Unpublish</button>}
              {r.status !== "archived" && <button className="btn" onClick={() => setStatus(r.id, "archived")}>Archive</button>}
            </div>
          )}
        </article>
      ))}
    </>
  );
}

export default function Page() {
  return <Shell admin><Suspense><Questions /></Suspense></Shell>;
}
