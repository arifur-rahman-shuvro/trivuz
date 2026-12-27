"use client";
import Skeleton from "@/ui/Skeleton";
import { useEffect, useState } from "react";
import AdminShell from "@/shell/AdminShell";
import { rpc } from "@/lib/supabase";

type Flag = { id: number; user_id: string; display_name: string; reason: string; at: string };

function Matches() {
  const [rows, setRows] = useState<Flag[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { rpc<Flag[]>("admin_match_flags").then(setRows, (e) => setError(e.message)); }, []);
  const [fast, setFast] = useState<{ id: string; name: string; answers: number; fast: number }[]>([]);
  useEffect(() => { rpc<typeof fast>("admin_suspicious").then(setFast, () => {}); }, []);
  return (
    <>
      <h1 className="text-2xl font-bold">Match flags</h1>
      <p className="muted">Unusual patterns in Arena matches. A flag is a reason to look, not proof of cheating.</p>
      {error && <p className="error" role="alert">{error}</p>}
      {!rows && !error && <Skeleton />}
      {rows?.length === 0 && <p className="card empty">Nothing suspicious so far.</p>}
      {fast.length > 0 && <h2 className="font-semibold text-lg">Very fast right answers (7 days)</h2>}
      {fast.map((r) => (
        <article key={r.id} className="card"><b>{r.name}</b><p>{r.fast} of {r.answers} answers were right in under 2 seconds.</p></article>
      ))}
      {rows?.map((r) => (
        <article key={r.id} className="card">
          <b>{r.display_name}</b>
          <p>{r.reason}</p>
          <p className="muted text-xs">{new Date(r.at).toLocaleString()}</p>
        </article>
      ))}
    </>
  );
}

export default function Page() {
  return <AdminShell perm="users"><Matches /></AdminShell>;
}
