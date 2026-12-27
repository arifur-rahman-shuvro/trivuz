"use client";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import AdminShell from "@/shell/AdminShell";
import { useMe } from "@/shell/Shell";
import { useWide } from "@/shell/useWide";
import { can } from "@/lib/roles";
import Rich from "@/ui/Rich";
import QuestionForm from "./QuestionForm";
import { blank, type Draft, type toItem } from "@/lib/form";
import TopicPicker, { findPath } from "./TopicPicker";
import { loadTree, type Subject } from "@/lib/curriculum";
import { rpc, supabase } from "@/lib/supabase";
import Duplicates from "./Duplicates";

type Version = { stem: string; stimulus: string | null; statements: string[]; options: string[]; correct: number; explanation: string | null; option_explanations: string[]; difficulty: string; source: string | null; board: string | null; year: number | null; steps?: string[]; suggested_time_limit_seconds?: number; time_source?: string };
type Row = { id: string; status: string; review_note: string | null; group_id: string | null; subtopic_id?: string | null; v: Version };
const L = "ABCDEF";

function Questions() {
  const me = useMe();
  const reviewer = can(me.role, "review");
  const [tree, setTree] = useState<Subject[]>([]);
  const params = useSearchParams();
  const [topic, setTopic] = useState(params.get("topic") ?? "");
  const [search, setSearch] = useState(params.get("q") ?? "");
  const [rows, setRows] = useState<Row[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [status, setFilter] = useState(params.get("status") ?? "all");
  const wide = useWide();
  const [selected, setSelected] = useState("");
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const [history, setHistory] = useState<{ id: string; list: (Version & { id: string; version: number; created_at: string })[] } | null>(null);
  useEffect(() => { loadTree().then(setTree, (e) => setError(e.message)); }, []);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [finding, setFinding] = useState(false);

  const load = useCallback(async () => {
    let query = supabase.from("questions").select("id,status,review_note,group_id,subtopic_id,v:question_versions!questions_current_version_id_fkey(*)");
    if (topic) query = query.eq("topic_id", topic);
    query = query.eq("removed", false);
    // Asked from the server, so old archived questions are found too, not only those among the latest 500.
    if (status !== "all") query = query.eq("status", status);
    const { data, error } = await query.order("created_at", { ascending: false }).limit(500);
    if (error) setError(error.message);
    else setRows(data as unknown as Row[]);
    const found = await Promise.all(["draft", "published", "archived"].map(async (s) => {
      let count = supabase.from("questions").select("id", { count: "exact", head: true }).eq("removed", false).eq("status", s);
      if (topic) count = count.eq("topic_id", topic);
      return [s, (await count).count ?? 0] as const;
    }));
    setCounts(Object.fromEntries(found));
  }, [topic, status]);
  useEffect(() => { load(); }, [load]);

  async function setStatus(id: string, status: string) {
    try {
      await rpc("admin_review", { p_ids: [id], p_action: status === "published" ? "publish" : status === "archived" ? "archive" : "unpublish" });
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function remove(ids: string[]) {
    if (!confirm(`Delete ${ids.length === 1 ? "this question" : `${ids.length} questions`} for good? This cannot be undone.`)) return;
    try {
      await rpc("admin_delete_questions", { p_ids: ids });
      setTicked(new Set());
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function save(id: string, item: ReturnType<typeof toItem>) {
    await rpc("admin_update_question", { p_question: id, p_item: item });
    setEditing(null);
    setError("");
    load();
  }
  /** A new question goes through the same checks as an import, and starts as a draft. */
  async function add(item: ReturnType<typeof toItem>) {
    const r = await rpc<{ inserted: number; errors: { message: string }[] }>("admin_import", { p_payload: { ...findPath(tree, topic), questions: [item] }, p_publish: false, p_dry_run: false });
    if (!r.inserted) throw new Error(r.errors[0]?.message ?? "This question is already in the bank.");
    setAdding(false);
    setNote("Saved as a draft.");
    load();
  }
  const asDraft = ({ v }: Row): Draft => ({
    stimulus: v.stimulus ?? "", question: v.stem, statements: v.statements.join("\n"), options: v.options.map((text, i) => ({ text, why: v.option_explanations[i] ?? "" })),
    correct: v.correct, explanation: v.explanation ?? "", steps: (v.steps ?? []).join("\n"), difficulty: v.difficulty,
    seconds: v.time_source === "admin" ? String(v.suggested_time_limit_seconds) : "", source: v.source ?? "", board: v.board ?? "", year: v.year ? String(v.year) : "",
  });
  const needle = search.trim().toLowerCase();
  const shown = rows.filter((r) => (status === "all" || r.status === status)
    && (!needle || [r.id, r.v.stem, r.v.stimulus, ...r.v.options, ...r.v.statements].join("\n").toLowerCase().includes(needle)));
  const drafts = shown.filter((r) => r.status === "draft");
  const asJson = ({ v }: Row) => JSON.stringify({ stimulus: v.stimulus ?? "", question: v.stem, statements: v.statements, options: v.options, answer: L[v.correct], explanation: v.explanation ?? "", option_explanations: v.option_explanations, difficulty: v.difficulty, source: v.source ?? "", board: v.board ?? "", year: v.year ?? "", steps: v.steps ?? [], ...(v.time_source === "admin" && { suggested_time_limit_seconds: v.suggested_time_limit_seconds }) }, null, 2);

  async function publishDrafts() {
    if (!confirm(`Publish ${drafts.length} drafts? Students will see them.`)) return;
    try {
      await rpc("admin_review", { p_ids: drafts.map((r) => r.id), p_action: "publish" });
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function showHistory(id: string) {
    if (history?.id === id) return setHistory(null);
    const { data, error } = await supabase.from("question_versions").select("*").eq("question_id", id).order("version", { ascending: false });
    if (error) setError(error.message);
    else setHistory({ id, list: data });
  }
  async function restore(id: string, v: Version) {
    if (!confirm("Use this old version again? It is saved as a new version.")) return;
    try {
      await rpc("admin_update_question", { p_question: id, p_item: JSON.parse(asJson({ v } as Row)) });
      setHistory(null);
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  // The first match is open on a large screen; on a phone nothing opens until tapped.
  const current = shown.find((r) => r.id === selected) ?? (wide ? shown[0] : undefined);
  const chosen = shown.filter((r) => ticked.has(r.id));
  function show(id: string) {
    if (editing && !confirm("Leave the editor? Unsaved changes are lost.")) return;
    setEditing(null);
    setSelected(!wide && selected === id ? "" : id);
  }
  async function bulk(action: "publish" | "unpublish" | "archive") {
    if (!confirm(`${action[0].toUpperCase()}${action.slice(1)} ${chosen.length} ${chosen.length === 1 ? "question" : "questions"}?`)) return;
    try {
      await rpc("admin_review", { p_ids: chosen.map((r) => r.id), p_action: action });
      setTicked(new Set());
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  const subtopics = tree.flatMap((s) => s.chapters.flatMap((c) => c.topics)).find((t) => t.id === topic)?.subtopics ?? [];
  async function setSubtopic(id: string, subtopic: string) {
    setError("");
    try { await rpc("admin_set_subtopic", { p_question: id, p_subtopic: subtopic || null }); load(); } catch (e) { setError((e as Error).message); }
  }
  /** Saves the chosen topic in the same shape that "Add questions" accepts. */
  function download() {
    if (status !== "all") return setError("Choose All before downloading.");
    const path = findPath(tree, topic)!;
    const questions = rows.filter((r) => r.status !== "archived").reverse().map((r) => ({ ...JSON.parse(asJson(r)), ...(r.group_id && { group: r.group_id }), ...(r.subtopic_id && { subtopic: subtopics.find((x) => x.id === r.subtopic_id)?.name }) }));
    const url = URL.createObjectURL(new Blob([JSON.stringify({ ...path, questions }, null, 2)], { type: "application/json" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `${path.subject} ${path.topic}.json` });
    a.click();
    URL.revokeObjectURL(url);
  }

  const detail = (r: Row) => (
        <article key={r.id} className="card space-y-2">
          <p className="muted">{[r.status, r.v.difficulty, r.v.board, r.v.year].filter(Boolean).join(" · ")}{r.v.suggested_time_limit_seconds && ` · ${r.v.suggested_time_limit_seconds}s (${r.v.time_source === "admin" ? "set by admin" : "estimated"})`}</p>
          {r.review_note && <p className="error">Sent back: {r.review_note}</p>}
          {r.v.stimulus && <p><Rich text={r.v.stimulus} /></p>}
          <p className="font-medium"><Rich text={r.v.stem} /></p>
          {r.v.statements.map((s, i) => <p key={i}>{["i", "ii", "iii", "iv", "v", "vi"][i]}. <Rich text={s} /></p>)}
          <ul>{r.v.options.map((o, i) => <li key={i}>{L[i]}. <Rich text={o} /> {i === r.v.correct && <b>✓</b>}</li>)}</ul>
          {subtopics.length > 0 && (reviewer || r.status === "draft") && (
            <select className="input" aria-label="Subtopic" value={r.subtopic_id ?? ""} onChange={(e) => setSubtopic(r.id, e.target.value)}>
              <option value="">No subtopic</option>{subtopics.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          )}
          {editing === r.id ? (
            <QuestionForm start={asDraft(r)} saveLabel="Save new version" onSave={(item) => save(r.id, item)} onCancel={() => setEditing(null)} />
          ) : (
            <div className="flex gap-2 flex-wrap">
              {(reviewer || r.status === "draft") && <button className="btn" onClick={() => setEditing(r.id)}>Edit</button>}
              {reviewer && r.status === "archived" && <button className="btn" onClick={() => setStatus(r.id, "draft")}>Restore to draft</button>}
              {reviewer && r.status !== "published" && <button className="btn" onClick={() => setStatus(r.id, "published")}>Publish</button>}
              {reviewer && r.status === "published" && <button className="btn" onClick={() => setStatus(r.id, "draft")}>Unpublish</button>}
              {reviewer && r.status !== "archived" && <button className="btn" onClick={() => setStatus(r.id, "archived")}>Archive</button>}
              {me.role === "admin" && <button className="btn btn-danger" onClick={() => remove([r.id])}>Delete</button>}
              <button className="btn" aria-expanded={history?.id === r.id} onClick={() => showHistory(r.id)}>Versions</button>
            </div>
          )}
          {history?.id === r.id && (
            <ol className="space-y-2">
              {history.list.map((v, i) => (
                <li key={v.id} className="border-t pt-2" style={{ borderColor: "var(--line)" }}>
                  <p className="muted">Version {v.version} · {new Date(v.created_at).toLocaleString()} · answer {L[v.correct]}{i === 0 && " · current"}</p>
                  <p><Rich text={v.stem} /></p>
                  <p className="muted">{v.options.map((o, n) => `${L[n]}. ${o}`).join("   ")}</p>
                  {i > 0 && (reviewer || r.status === "draft") && <button className="btn" onClick={() => restore(r.id, v)}>Restore</button>}
                </li>
              ))}
            </ol>
          )}
        </article>
  );

  return (
    <>
      <h1 className="wide-main text-2xl font-bold">Questions</h1>
      <TopicPicker tree={tree} value={topic} onChange={(v) => { setTopic(v); setEditing(null); setAdding(false); setNote(""); }} />
      {topic && (adding ? (
        <section className="card"><h2 className="font-semibold mb-2">New question</h2><QuestionForm start={blank()} saveLabel="Save draft" onSave={add} onCancel={() => setAdding(false)} /></section>
      ) : <button className="btn btn-primary w-full" onClick={() => { setAdding(true); setNote(""); }}>New question</button>)}
      {!topic && <p className="muted">Choose a topic to write a new question.</p>}
      {note && <p className="success" role="status">{note}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="grid gap-2 lg:grid-cols-[1fr_auto]">
        <input className="input" type="search" placeholder="Search question or option text" aria-label="Search questions" value={search} onChange={(e) => setSearch(e.target.value)} />
        <div className="flex flex-wrap gap-1" role="group" aria-label="Status">
          {[["all", "All"], ["draft", "Drafts"], ["published", "Published"], ["archived", "Archived"]].map(([v, l]) => (
            <button key={v} className={`btn whitespace-nowrap !px-3 ${status === v ? "chip-on" : ""}`} aria-pressed={status === v} onClick={() => { setFilter(v); setTicked(new Set()); }}>{l}{v !== "all" && ` ${counts[v] ?? 0}`}</button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <p className="muted mr-auto">{shown.length} questions{!topic && " (searching the latest 500)"}</p>
        {reviewer && drafts.length > 0 && <button className="btn btn-primary" onClick={publishDrafts}>Publish {drafts.length} drafts shown</button>}
        <button className="btn" aria-expanded={finding} onClick={() => setFinding(!finding)}>Find near duplicates</button>
        {topic && rows.length > 0 && <button className="btn" onClick={download}>Download this topic (JSON)</button>}
      </div>
      {reviewer && shown.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 min-h-11 px-3"><input type="checkbox" checked={chosen.length === shown.length} onChange={(e) => setTicked(new Set(e.target.checked ? shown.map((r) => r.id) : []))} />Select all</label>
          {chosen.length > 0 && <>
            <span className="muted">{chosen.length} selected</span>
            <button className="btn" onClick={() => bulk("publish")}>Publish</button>
            <button className="btn" onClick={() => bulk("unpublish")}>Unpublish</button>
            <button className="btn" onClick={() => bulk("archive")}>Archive</button>
            {me.role === "admin" && <button className="btn btn-danger" onClick={() => remove(chosen.map((r) => r.id))}>Delete</button>}
          </>}
        </div>
      )}
      {finding && <Duplicates reviewer={reviewer} admin={me.role === "admin"} onChange={load} />}
      <div className="studio">
        <ul className="studio-list" aria-label="Question list">
          {shown.map((r) => (
            <li key={r.id} className="space-y-2">
              <div className="studio-row" data-on={current?.id === r.id}>
                {reviewer && <input type="checkbox" aria-label={`Select: ${r.v.stem}`} checked={ticked.has(r.id)} onChange={() => { const next = new Set(ticked); if (!next.delete(r.id)) next.add(r.id); setTicked(next); }} />}
                <button className="flex-1 min-w-0 text-left cursor-pointer" aria-current={current?.id === r.id ? "true" : undefined} onClick={() => show(r.id)}>
                  <span className="clamp-2 font-medium"><Rich text={r.v.stem} /></span>
                  <span className="muted block">{[r.status, r.v.difficulty, r.v.board, r.v.year].filter(Boolean).join(" · ")}{r.review_note && " · sent back"}</span>
                </button>
              </div>
              {wide === false && current?.id === r.id && detail(r)}
            </li>
          ))}
        </ul>
        {wide && current && <div className="studio-detail">{detail(current)}</div>}
      </div>
    </>
  );
}

export default function Page() {
  return <AdminShell perm="content"><Suspense><Questions /></Suspense></AdminShell>;
}
