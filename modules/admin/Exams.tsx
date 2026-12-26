"use client";
import { useCallback, useEffect, useState } from "react";
import AdminShell from "@/shell/AdminShell";
import { rpc, supabase } from "@/lib/supabase";
import { chapterLabel, loadTree, type Subject } from "@/lib/curriculum";
import { KINDS, type Exam } from "@/lib/exam";

const iso = (local: string) => (local ? new Date(local).toISOString() : null);
const list = (text: string) => text.split(",").map((x) => x.trim()).filter(Boolean);
const empty = { title: "", kind: "model", level: "SSC", duration_min: "30", question_count: "30", total_marks: "30", negative: "0", attempt_limit: "", opens_at: "", closes_at: "", release_at: "", boards: "", years: "" };

function AdminExams() {
  const [tree, setTree] = useState<Subject[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [f, setF] = useState(empty);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [secret, setSecret] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("exams").select("*").is("tournament_id", null).order("created_at", { ascending: false }).limit(100);
    if (error) setMsg({ ok: false, text: error.message });
    else setExams(data as Exam[]);
  }, []);
  useEffect(() => { loadTree().then(setTree, (e) => setMsg({ ok: false, text: e.message })); load(); }, [load]);

  const field = (key: keyof typeof empty, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block">{label}<input className="input" value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} {...props} /></label>
  );
  function toggle(ids: string[]) {
    const next = new Set(picked);
    const all = ids.every((id) => next.has(id));
    ids.forEach((id) => (all ? next.delete(id) : next.add(id)));
    setPicked(next);
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const r = await rpc<{ questions: number }>("admin_create_exam", { p: {
        ...f, attempt_limit: f.attempt_limit || null, opens_at: iso(f.opens_at), closes_at: iso(f.closes_at), release_at: iso(f.release_at),
        boards: f.boards ? list(f.boards) : [], years: f.years ? list(f.years) : [], topics: [...picked], source: secret ? "draft" : "published", shuffle_options: shuffle,
      } });
      setMsg({ ok: true, text: `Exam created with ${r.questions} questions.` });
      setF({ ...empty, level: f.level, kind: f.kind });
      setPicked(new Set());
      load();
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    }
    setBusy(false);
  }

  async function setStatus(id: string, status: string) {
    const { error } = await supabase.from("exams").update({ status }).eq("id", id);
    setMsg(error ? { ok: false, text: error.message } : null);
    load();
  }

  return (
    <>
      <h1 className="text-2xl font-bold">Exams</h1>
      <form className="card space-y-2" onSubmit={create}>
        <h2 className="font-semibold">New exam</h2>
        {field("title", "Title", { required: true, maxLength: 120 })}
        <div className="flex gap-2">
          <select className="input" aria-label="Type" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>
            {Object.entries(KINDS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <select className="input !w-28" aria-label="Level" value={f.level} onChange={(e) => { setF({ ...f, level: e.target.value }); setPicked(new Set()); }}><option>SSC</option><option>HSC</option></select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {field("question_count", "Questions", { type: "number", min: 1, max: 200, required: true })}
          {field("duration_min", "Minutes", { type: "number", min: 1, max: 300, required: true })}
          {field("total_marks", "Total marks", { type: "number", min: 0.5, step: 0.5, required: true })}
          {field("negative", "Lost per wrong", { type: "number", min: 0, step: 0.05, required: true })}
        </div>
        <fieldset className="border rounded-lg p-2" style={{ borderColor: "var(--line)" }}>
          <legend className="font-semibold">Topics</legend>
          {tree.filter((s) => s.level === f.level).map((s) => s.chapters.map((c) => (
            <details key={c.id}>
              <summary className="cursor-pointer min-h-11 content-center">{s.name} · {chapterLabel(c)} <span className="muted">{c.topics.filter((t) => picked.has(t.id)).length || ""}</span></summary>
              <label className="flex items-center gap-2 min-h-11 pl-4"><input type="checkbox" disabled={!c.topics.length} checked={c.topics.length > 0 && c.topics.every((t) => picked.has(t.id))} onChange={() => toggle(c.topics.map((t) => t.id))} /><b>Whole chapter</b></label>
              {c.topics.map((t) => <label key={t.id} className="flex items-center gap-2 min-h-11 pl-4"><input type="checkbox" checked={picked.has(t.id)} onChange={() => toggle([t.id])} />{t.name}</label>)}
            </details>
          )))}
          <button type="button" className="btn w-full" onClick={() => toggle(tree.filter((s) => s.level === f.level).flatMap((s) => s.chapters.flatMap((c) => c.topics.map((t) => t.id))))}>Whole {f.level} syllabus</button>
        </fieldset>
        <details>
          <summary className="cursor-pointer min-h-11 content-center font-semibold">More rules (optional)</summary>
          <div className="space-y-2">
            {field("boards", "Only these boards (comma separated)")}
            {field("years", "Only these years (comma separated)")}
            {field("attempt_limit", "Attempt limit (blank = no limit)", { type: "number", min: 1, max: 100 })}
            {field("opens_at", "Opens", { type: "datetime-local" })}
            {field("closes_at", "Closes", { type: "datetime-local" })}
            {field("release_at", "Show answers at (blank = right after submitting)", { type: "datetime-local" })}
            <p className="muted">With any of these times in the future, the paper’s questions are hidden from practice, arena and offline downloads until the last of them passes.</p>
            <label className="flex items-center gap-2 min-h-11"><input type="checkbox" checked={shuffle} onChange={(e) => setShuffle(e.target.checked)} />Shuffle answer options</label>
            <label className="flex items-center gap-2 min-h-11"><input type="checkbox" checked={secret} onChange={(e) => setSecret(e.target.checked)} />Use draft questions only (not seen in practice)</label>
          </div>
        </details>
        {msg && <p className={msg.ok ? "success" : "error"} role="status">{msg.text}</p>}
        <button className="btn btn-primary w-full" disabled={busy || !picked.size}>Create and publish</button>
      </form>

      {exams.map((e) => (
        <article key={e.id} className="card flex items-center justify-between gap-3">
          <div><b>{e.title}</b><div className="muted">{e.level} · {e.question_count} questions · {e.duration_min} min · {e.status}</div></div>
          <button className="btn" onClick={() => setStatus(e.id, e.status === "published" ? "archived" : "published")}>{e.status === "published" ? "Archive" : "Publish"}</button>
        </article>
      ))}
    </>
  );
}

export default function Page() {
  return <AdminShell perm="exams"><AdminExams /></AdminShell>;
}
