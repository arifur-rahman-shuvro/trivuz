"use client";
import { useCallback, useEffect, useState } from "react";
import AdminShell from "@/shell/AdminShell";
import Rich from "@/ui/Rich";
import { supabase } from "@/lib/supabase";
import { chapterLabel, loadTree, type Subject } from "@/lib/curriculum";

type Row = { id: string; chapter_id: string; title: string; body: string; published: boolean };
const EMPTY = { id: "", chapter_id: "", title: "", body: "", published: false };

function Notes() {
  const [tree, setTree] = useState<Subject[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [f, setF] = useState<Row>(EMPTY);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await supabase.from("study_notes").select("id,chapter_id,title,body,published").order("updated_at", { ascending: false }).limit(500);
    if (error) setError(error.message);
    else setRows(data as Row[]);
  }, []);
  useEffect(() => { loadTree().then(setTree, (e) => setError(e.message)); load(); }, [load]);
  const chapters = tree.filter((s) => !s.archived).flatMap((s) => s.chapters.map((c) => ({ id: c.id, label: `${s.level} · ${s.name} · ${chapterLabel(c)}` })));

  return (
    <>
      <h1 className="text-2xl font-bold">Notes and formulas</h1>
      <p className="muted">Short notes for a chapter. Math goes between $ signs. Leave a blank line between paragraphs.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <form className="card space-y-2" onSubmit={async (e) => {
        e.preventDefault();
        const row = { chapter_id: f.chapter_id, title: f.title.trim(), body: f.body, published: f.published, updated_at: new Date().toISOString() };
        const { error } = f.id ? await supabase.from("study_notes").update(row).eq("id", f.id) : await supabase.from("study_notes").insert(row);
        setError(error?.message ?? "");
        if (!error) setF(EMPTY);
        load();
      }}>
        <h2 className="font-semibold">{f.id ? "Edit note" : "New note"}</h2>
        <select className="input" aria-label="Chapter" required value={f.chapter_id} onChange={(e) => setF({ ...f, chapter_id: e.target.value })}>
          <option value="">Choose a chapter…</option>{chapters.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
        <input className="input" placeholder="Title, e.g. Motion formulas" aria-label="Title" required maxLength={120} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
        <textarea className="input" rows={8} maxLength={20000} placeholder="Text" aria-label="Text" value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />
        {f.body && <div className="rounded-lg p-3 whitespace-pre-wrap" style={{ background: "var(--soft)" }}><Rich text={f.body} /></div>}
        <label className="flex items-center gap-2 min-h-11"><input type="checkbox" checked={f.published} onChange={(e) => setF({ ...f, published: e.target.checked })} />Students can see it</label>
        <div className="flex gap-2">
          <button className="btn btn-primary flex-1">Save</button>
          {f.id && <button type="button" className="btn" onClick={() => setF(EMPTY)}>Cancel</button>}
        </div>
      </form>
      {rows.map((r) => (
        <article key={r.id} className="card flex justify-between items-center gap-2">
          <div className="min-w-0"><b className="break-words">{r.title}</b><p className="muted">{chapters.find((c) => c.id === r.chapter_id)?.label}{r.published ? "" : " · draft"}</p></div>
          <span className="flex gap-1">
            <button className="btn" aria-label={`Edit ${r.title}`} onClick={() => { setF(r); scrollTo({ top: 0 }); }}>✎</button>
            <button className="btn" aria-label={`Delete ${r.title}`} onClick={async () => {
              if (!confirm(`Delete "${r.title}"?`)) return;
              const { error } = await supabase.from("study_notes").delete().eq("id", r.id);
              setError(error?.message ?? "");
              load();
            }}>✕</button>
          </span>
        </article>
      ))}
    </>
  );
}

export default function Page() {
  return <AdminShell perm="content"><Notes /></AdminShell>;
}
