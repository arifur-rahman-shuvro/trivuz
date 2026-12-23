"use client";
import { useCallback, useEffect, useState } from "react";
import AdminShell from "@/shell/AdminShell";
import { supabase } from "@/lib/supabase";

type Row = { id: string; title: string; body: string; level: string | null; ends_at: string | null; created_at: string };

function Announcements() {
  const [rows, setRows] = useState<Row[]>([]);
  const [f, setF] = useState({ title: "", body: "", level: "", ends_at: "" });
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await supabase.from("announcements").select("*").order("created_at", { ascending: false }).limit(50);
    if (error) setError(error.message);
    else setRows(data as Row[]);
  }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <>
      <h1 className="text-2xl font-bold">Announcements</h1>
      <p className="muted">Shown at the top of the student Home screen.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <form className="card space-y-2" onSubmit={async (e) => {
        e.preventDefault();
        const { error } = await supabase.from("announcements").insert({ title: f.title.trim(), body: f.body.trim(), level: f.level || null, ends_at: f.ends_at ? new Date(f.ends_at).toISOString() : null });
        setError(error?.message ?? "");
        if (!error) setF({ title: "", body: "", level: "", ends_at: "" });
        load();
      }}>
        <input className="input" placeholder="Title" aria-label="Title" required maxLength={80} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
        <textarea className="input" rows={3} placeholder="Message" aria-label="Message" maxLength={500} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />
        <select className="input" aria-label="Who sees it" value={f.level} onChange={(e) => setF({ ...f, level: e.target.value })}><option value="">Everyone</option><option value="SSC">SSC students</option><option value="HSC">HSC students</option></select>
        <label className="block">Hide after (optional)<input className="input" type="datetime-local" value={f.ends_at} onChange={(e) => setF({ ...f, ends_at: e.target.value })} /></label>
        <button className="btn btn-primary w-full">Publish announcement</button>
      </form>
      {rows.map((r) => (
        <article key={r.id} className="card flex justify-between gap-3">
          <div><b>{r.title}</b><p>{r.body}</p><p className="muted">{r.level ?? "Everyone"}{r.ends_at && ` · ${Date.parse(r.ends_at) < Date.now() ? "ended" : "until " + new Date(r.ends_at).toLocaleString()}`}</p></div>
          <button className="btn" aria-label={`Delete ${r.title}`} onClick={async () => {
            if (!confirm(`Delete "${r.title}"?`)) return;
            const { error } = await supabase.from("announcements").delete().eq("id", r.id);
            setError(error?.message ?? "");
            load();
          }}>✕</button>
        </article>
      ))}
    </>
  );
}

export default function Page() {
  return <AdminShell perm="admin"><Announcements /></AdminShell>;
}
