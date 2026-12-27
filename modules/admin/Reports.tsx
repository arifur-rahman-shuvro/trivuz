"use client";
import Skeleton from "@/ui/Skeleton";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import AdminShell from "@/shell/AdminShell";
import { useMe } from "@/shell/Shell";
import { can } from "@/lib/roles";
import Rich from "@/ui/Rich";
import { supabase } from "@/lib/supabase";

type Row = { id: string; reason: string; note: string | null; created_at: string; question_id: string; q: { topic_id: string; v: { stem: string; options: string[]; correct: number } } };
const REASONS: Record<string, string> = { wrong_answer: "Wrong answer", typo: "Typo or formatting", unclear: "Unclear", other: "Other" };

function Reports() {
  const me = useMe();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await supabase.from("question_reports")
      .select("id,reason,note,created_at,question_id,q:questions(topic_id,v:question_versions!questions_current_version_id_fkey(stem,options,correct))")
      .eq("status", "open").order("created_at").limit(100);
    if (error) setError(error.message);
    else setRows(data as unknown as Row[]);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function close(id: string, status: "resolved" | "dismissed") {
    const { error } = await supabase.from("question_reports").update({ status }).eq("id", id);
    setError(error?.message ?? "");
    load();
  }

  return (
    <>
      <h1 className="text-2xl font-bold">Reports</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {!rows && !error && <Skeleton />}
      {rows?.length === 0 && <p className="muted empty">No open reports.</p>}
      {rows?.map((r) => (
        <article key={r.id} className="card space-y-2">
          <p className="muted">{REASONS[r.reason] ?? r.reason} · {new Date(r.created_at).toLocaleString()}</p>
          {r.note && <p>“{r.note}”</p>}
          <p className="font-medium"><Rich text={r.q.v.stem} /></p>
          <ul>{r.q.v.options.map((o, i) => <li key={i}>{"ABCDEF"[i]}. <Rich text={o} /> {i === r.q.v.correct && <b>✓</b>}</li>)}</ul>
          <div className="flex gap-2 flex-wrap">
            <Link className="btn" href={`/admin/questions?topic=${r.q.topic_id}&q=${r.question_id}`}>Open question</Link>
            {can(me.role, "review") && <button className="btn" onClick={() => close(r.id, "resolved")}>Resolved</button>}
            {can(me.role, "review") && <button className="btn" onClick={() => close(r.id, "dismissed")}>Dismiss</button>}
          </div>
        </article>
      ))}
    </>
  );
}

export default function Page() {
  return <AdminShell perm="content"><Reports /></AdminShell>;
}
