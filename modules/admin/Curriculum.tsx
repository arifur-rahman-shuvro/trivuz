"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import AdminShell from "@/shell/AdminShell";
import { useMe } from "@/shell/Shell";
import { rpc, supabase } from "@/lib/supabase";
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
    setError(!error ? "" : error.code === "23505" ? "That name already exists." : error.message);
    await load();
    return !error;
  }
  /** Shows what would go, then asks for the name before anything is deleted. */
  async function remove(kind: string, id: string, name: string, paper?: number) {
    setError("");
    try {
      const args = { p_kind: kind, p_id: id, p_paper: paper ?? null };
      const n = await rpc<{ questions: number; kept: number }>("admin_delete_curriculum", { ...args, p_dry_run: true });
      const typed = prompt(`Delete "${name}" and everything inside it? ${n.questions} questions will be deleted${kind === "chapter" || kind === "paper" || kind === "subject" ? ", with its notes" : ""}.${n.kept ? ` ${n.kept} of them are in students' past tests, exams or matches: they disappear from the app but stay in those results.` : ""} This cannot be undone.\n\nType DELETE to confirm.`);
      if (typed?.trim().toUpperCase() !== "DELETE") return;
      await rpc("admin_delete_curriculum", { ...args, p_dry_run: false });
    } catch (e) {
      setError((e as Error).message);
    }
    await load();
  }
  const tools = (table: string, id: string, name: string) => (
    <span className="flex gap-1">
      <button className="btn" aria-label={`Rename ${name}`} onClick={() => { const n = prompt("New name", name)?.trim(); if (n) run(supabase.from(table).update({ name: n }).eq("id", id)); }}>✎</button>
      {me.role === "admin" && <button className="btn btn-danger" aria-label={`Delete ${name}`} onClick={() => remove(table.slice(0, -1), id, name)}>✕</button>}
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
          <div className="flex justify-between items-center gap-2"><h2 className="font-bold text-lg">{s.level} · {s.name}{s.archived && <span className="muted"> (old version)</span>}</h2>{tools("subjects", s.id, s.name)}</div>
          <p className="muted">{s.curriculum}{s.academic_year && ` · ${s.academic_year}`}{s.optional && " · optional subject"}</p>
          {!s.archived && (
            <div className="flex flex-wrap gap-2 items-center">
              <label className="flex items-center gap-2 min-h-11"><input type="checkbox" checked={!!s.optional} onChange={(e) => run(supabase.from("subjects").update({ optional: e.target.checked }).eq("id", s.id))} />Optional (4th) subject</label>
              <button className="btn" onClick={() => { const y = prompt("Academic year, e.g. 2026-27", s.academic_year ?? ""); if (y !== null) run(supabase.from("subjects").update({ academic_year: y.trim() || null }).eq("id", s.id)); }}>Academic year</button>
              {me.role === "admin" && <button className="btn" onClick={() => {
                const name = prompt(`New curriculum version of ${s.name}. Chapters and topics are copied, questions stay with the old one. Name it:`, "NCTB ")?.trim();
                if (name && name !== "NCTB") run(supabase.rpc("admin_new_curriculum_version", { p_subject: s.id, p_curriculum: name, p_year: prompt("Academic year (optional)") ?? "" }));
              }}>New version</button>}
            </div>
          )}
          {me.role === "admin" && (
            <div className="flex flex-wrap gap-2">
              {[1, 2].filter((p) => s.chapters.some((c) => c.paper === p)).map((p) => <button key={p} className="btn btn-danger" onClick={() => remove("paper", s.id, `${s.name} Paper ${p}`, p)}>Delete Paper {p}</button>)}
            </div>
          )}
          {s.chapters.map((c) => (
            <details key={c.id} className="border-t mt-2 pt-2" style={{ borderColor: "var(--line)" }}>
              <summary className="cursor-pointer min-h-11">{chapterLabel(c)} <span className="muted">· {c.topics.length} topics</span></summary>
              <div className="pl-3 space-y-1">
                {tools("chapters", c.id, c.name)}
                <label className="flex items-center gap-2 min-h-11"><input type="checkbox" checked={c.in_syllabus !== false} onChange={(e) => run(supabase.from("chapters").update({ in_syllabus: e.target.checked }).eq("id", c.id))} />In the board syllabus</label>
                <button className="btn" onClick={() => { const r = prompt("NCTB book reference, e.g. Chapter 3", c.nctb_ref ?? ""); if (r !== null) run(supabase.from("chapters").update({ nctb_ref: r.trim() || null }).eq("id", c.id)); }}>NCTB: {c.nctb_ref || "not set"}</button>
                {c.topics.map((t) => (
                  <div key={t.id}>
                    <div className="flex items-center gap-2">
                      <span className="flex-1">{t.name}</span>
                      <Link className="btn" href={`/admin/import?topic=${t.id}`}>+ Questions</Link>
                      {tools("topics", t.id, t.name)}
                    </div>
                    <details className="pl-4">
                      <summary className="cursor-pointer muted min-h-11 content-center">{t.subtopics?.length ?? 0} subtopics</summary>
                      {t.subtopics?.map((x) => <div key={x.id} className="flex items-center gap-2"><span className="flex-1">{x.name}</span>{tools("subtopics", x.id, x.name)}</div>)}
                      <AddName placeholder="New subtopic" onAdd={(name) => run(supabase.from("subtopics").insert({ topic_id: t.id, name, position: t.subtopics?.length ?? 0 }))} />
                    </details>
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
