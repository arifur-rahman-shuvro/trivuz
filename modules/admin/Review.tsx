"use client";
import Skeleton from "@/ui/Skeleton";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import AdminShell from "@/shell/AdminShell";
import Rich from "@/ui/Rich";
import { rpc, supabase } from "@/lib/supabase";

type Row = { id: string; topic_id: string; review_note: string | null; t: { name: string }; v: { stimulus: string | null; stem: string; statements: string[]; options: string[]; correct: number; explanation: string | null; difficulty: string } };
const L = "ABCDEF";

function Review() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const { data, count, error } = await supabase.from("questions")
      .select("id,topic_id,review_note,t:topics(name),v:question_versions!questions_current_version_id_fkey(stimulus,stem,statements,options,correct,explanation,difficulty)", { count: "exact" })
      .eq("status", "draft").order("review_note", { nullsFirst: true }).order("created_at").limit(20);
    if (error) return setError(error.message);
    setRows(data as unknown as Row[]);
    setTotal(count ?? 0);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function act(ids: string[], action: "publish" | "reject" | "archive") {
    let note: string | null = null;
    if (action === "reject") {
      note = prompt("What needs fixing?")?.trim() || null;
      if (!note) return;
    }
    if (action === "publish" && ids.length > 1 && !confirm(`Publish ${ids.length} questions? Students will see them.`)) return;
    setBusy(true);
    setError("");
    try {
      await rpc("admin_review", { p_ids: ids, p_action: action, p_note: note });
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }
  const fresh = rows?.filter((r) => !r.review_note) ?? [];

  return (
    <>
      <h1 className="text-2xl font-bold">Review queue</h1>
      <p className="muted">{total} {total === 1 ? "draft" : "drafts"}. Check the answer and explanation, then approve.</p>
      {error && <p className="error" role="alert">{error}</p>}
      {!rows && !error && <Skeleton />}
      {rows?.length === 0 && <p className="card">All caught up ✓</p>}
      {fresh.length > 1 && <button className="btn btn-primary w-full" disabled={busy} onClick={() => act(fresh.map((r) => r.id), "publish")}>Approve these {fresh.length}</button>}
      {rows?.map((r) => (
        <article key={r.id} className="card space-y-2">
          <p className="muted">{r.t.name} · {r.v.difficulty}</p>
          {r.review_note && <p className="error">Sent back: {r.review_note}</p>}
          {r.v.stimulus && <div><Rich text={r.v.stimulus} /></div>}
          <p className="font-medium"><Rich text={r.v.stem} /></p>
          {r.v.statements.map((s, i) => <p key={i}>{["i", "ii", "iii", "iv", "v", "vi"][i]}. <Rich text={s} /></p>)}
          <ul>{r.v.options.map((o, i) => <li key={i} className={i === r.v.correct ? "font-bold" : ""}>{L[i]}. <Rich text={o} />{i === r.v.correct && " ✓"}</li>)}</ul>
          {r.v.explanation ? <p className="muted"><Rich text={r.v.explanation} /></p> : <p className="muted">⚠ No explanation</p>}
          <div className="grid grid-cols-2 gap-2">
            <button className="btn btn-primary" disabled={busy} onClick={() => act([r.id], "publish")}>Approve</button>
            <button className="btn" disabled={busy} onClick={() => act([r.id], "reject")}>Send back</button>
            <Link className="btn" href={`/admin/questions?topic=${r.topic_id}&q=${r.id}`}>Edit</Link>
            <button className="btn" disabled={busy} onClick={() => act([r.id], "archive")}>Archive</button>
          </div>
        </article>
      ))}
    </>
  );
}

export default function Page() {
  return <AdminShell perm="review"><Review /></AdminShell>;
}
