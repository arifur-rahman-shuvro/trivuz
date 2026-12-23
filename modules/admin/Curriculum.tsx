"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import AdminShell from "@/shell/AdminShell";
import { useMe } from "@/shell/Shell";
import { supabase } from "@/lib/supabase";
import { chapterLabel, loadTree, type Subject } from "@/lib/curriculum";

function AddName({ placeholder, onAdd }: { placeholder: string; onAdd: (name: string) => Promise<boolean> }) {
  const [name, setName] = useState("");
  return (
    <form className="flex gap-2 my-1" onSubmit={async (e) => { e.preventDefault(); if (name.trim() && (await onAdd(name.trim()))) setName(""); }}>
      <input className="input" placeholder={placeholder} aria-label={placeholder} value={name} onChange={(e) => setName(e.target.value)} />
      <button className="btn">Add</button>
    </form>
  );
}

function Curriculum() {
  const me = useMe();
  const [tree, setTree] = useState<Subject[]>([]);
  const [level, setLevel] = useState("SSC");
  const [group, setGroup] = useState("Science");
  const [paper, setPaper] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(() => loadTree().then(setTree, (e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);

  async function run(q: PromiseLike<{ error: { code?: string; message: string } | null }>) {
    const { error } = await q;
    setError(!error ? "" : error.code === "23505" ? "That name already exists." : error.code === "23503" ? "This still has questions, so it cannot be deleted. Archive or move them first." : error.message);
    await load();
    return !error;
  }
  const tools = (table: string, id: string, name: string) => (
    <span className="flex gap-1">
      <button className="btn" aria-label={`Rename ${name}`} onClick={() => { const n = prompt("New name", name)?.trim(); if (n) run(supabase.from(table).update({ name: n }).eq("id", id)); }}>✎</button>
      {me.role === "admin" && <button className="btn" aria-label={`Delete ${name}`} onClick={() => { if (confirm(`Delete "${name}" and everything inside it?`)) run(supabase.from(table).delete().eq("id", id)); }}>✕</button>}
    </span>
  );

  return (
    <>
      <h1 className="text-2xl font-bold">Curriculum</h1>
      <p className="muted">Create a subject, then its chapters, then their topics.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <section className="card">
        <h2 className="font-semibold">New subject</h2>
        <div className="flex gap-2 my-1">
          <select className="input" aria-label="Level" value={level} onChange={(e) => setLevel(e.target.value)}><option>SSC</option><option>HSC</option></select>
          <select className="input" aria-label="Group" value={group} onChange={(e) => setGroup(e.target.value)}>
            <option>Science</option><option>Humanities</option><option>Business Studies</option><option value="">All groups</option>
          </select>
        </div>
        <AddName placeholder="Subject name, e.g. Physics" onAdd={(name) => run(supabase.from("subjects").insert({ level, group_name: group || null, name }))} />
      </section>

      {tree.map((s) => (
        <section key={s.id} className="card">
          <div className="flex justify-between items-center gap-2"><h2 className="font-bold text-lg">{s.level} · {s.name}</h2>{tools("subjects", s.id, s.name)}</div>
          {s.chapters.map((c) => (
            <details key={c.id} className="border-t mt-2 pt-2" style={{ borderColor: "var(--line)" }}>
              <summary className="cursor-pointer min-h-11">{chapterLabel(c)} <span className="muted">· {c.topics.length} topics</span></summary>
              <div className="pl-3 space-y-1">
                {tools("chapters", c.id, c.name)}
                {c.topics.map((t) => (
                  <div key={t.id} className="flex items-center gap-2">
                    <span className="flex-1">{t.name}</span>
                    <Link className="btn" href={`/admin/import?topic=${t.id}`}>+ Questions</Link>
                    {tools("topics", t.id, t.name)}
                  </div>
                ))}
                <AddName placeholder="New topic" onAdd={(name) => run(supabase.from("topics").insert({ chapter_id: c.id, name, position: c.topics.length }))} />
              </div>
            </details>
          ))}
          <div className="mt-2 flex gap-2 items-start">
            {s.level === "HSC" && (
              <select className="input !w-28 mt-1" aria-label="Paper" value={paper} onChange={(e) => setPaper(e.target.value)}>
                <option value="">No paper</option><option value="1">Paper 1</option><option value="2">Paper 2</option>
              </select>
            )}
            <div className="flex-1">
              <AddName placeholder="New chapter" onAdd={(name) => run(supabase.from("chapters").insert({ subject_id: s.id, name, paper: s.level === "HSC" && paper ? Number(paper) : null, position: s.chapters.length }))} />
            </div>
          </div>
        </section>
      ))}
    </>
  );
}

export default function Page() {
  return <AdminShell perm="content"><Curriculum /></AdminShell>;
}
