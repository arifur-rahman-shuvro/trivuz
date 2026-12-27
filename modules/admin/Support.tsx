"use client";
import Skeleton from "@/ui/Skeleton";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import AdminShell from "@/shell/AdminShell";
import Rich from "@/ui/Rich";
import { rpc } from "@/lib/supabase";

type Problem = { id: string; message: string; page: string | null; created_at: string; resolved_at: string | null; name: string | null };
type Odd = { id: string; stem: string; students: number; accuracy: number; wrong_leads: boolean };

function Support() {
  const [rows, setRows] = useState<Problem[] | null>(null);
  const [odd, setOdd] = useState<Odd[] | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => {
    rpc<Problem[]>("admin_problems").then(setRows, (e) => setError(e.message));
    rpc<Odd[]>("admin_quality").then(setOdd, (e) => setError(e.message));
  }, []);
  useEffect(load, [load]);
  return (
    <>
      <h1 className="text-2xl font-bold">Support and quality</h1>
      {error && <p className="error" role="alert">{error}</p>}
      <h2 className="font-semibold text-lg">Problem reports</h2>
      {!rows && !error && <Skeleton />}
      {rows?.length === 0 && <p className="card">No reports.</p>}
      {rows?.map((r) => (
        <article key={r.id} className="card space-y-1">
          <p className="break-words whitespace-pre-wrap">{r.message}</p>
          <p className="muted">{r.name ?? "Deleted account"} · {new Date(r.created_at).toLocaleString()}</p>
          {r.resolved_at ? <p className="success">✓ Closed</p>
            : <button className="btn" onClick={() => rpc("admin_resolve_problem", { p_id: r.id }).then(load, (e) => setError(e.message))}>Mark as closed</button>}
        </article>
      ))}
      <h2 className="font-semibold text-lg">Questions to check</h2>
      <p className="muted">Shown after 20 students: under 20% answer right, or one wrong option beats the right one.</p>
      {odd?.length === 0 && <p className="card empty">Nothing looks odd.</p>}
      {odd?.map((q) => (
        <article key={q.id} className="card space-y-1">
          <div><Rich text={q.stem} /></div>
          <p className="muted">{q.accuracy}% right · {q.students} students{q.wrong_leads && " · a wrong option is chosen most"}</p>
          <Link href="/admin/questions" className="underline">Open questions</Link>
        </article>
      ))}
    </>
  );
}

export default function Page() {
  return <AdminShell perm="content"><Support /></AdminShell>;
}
