"use client";
import { useEffect, useState } from "react";
import AdminShell from "@/shell/AdminShell";
import { rpc } from "@/lib/supabase";

type Flag = { id: number; user_id: string; display_name: string; reason: string; at: string };

function Matches() {
  const [rows, setRows] = useState<Flag[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { rpc<Flag[]>("admin_match_flags").then(setRows, (e) => setError(e.message)); }, []);
  return (
    <>
      <h1 className="text-2xl font-bold">Match flags</h1>
      <p className="muted">Unusual patterns in Arena matches. A flag is a reason to look, not proof of cheating.</p>
      {error && <p className="error" role="alert">{error}</p>}
      {!rows && !error && <p className="muted">Loading…</p>}
      {rows?.length === 0 && <p className="card">Nothing suspicious so far.</p>}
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
