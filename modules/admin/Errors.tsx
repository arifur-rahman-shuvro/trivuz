"use client";
import Skeleton from "@/ui/Skeleton";
import { useEffect, useState } from "react";
import AdminShell from "@/shell/AdminShell";
import { rpc } from "@/lib/supabase";

type Row = { kind: "error" | "slow"; message: string; page: string; times: number; people: number; last: string; agent: string };

function Errors() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { rpc<Row[]>("admin_errors").then(setRows, (e) => setError(e.message)); }, []);
  return (
    <>
      <h1 className="text-2xl font-bold">App errors</h1>
      <p className="muted">Crashes and very slow loads seen by signed-in people in the last 30 days.</p>
      {error && <p className="error" role="alert">{error}</p>}
      {!rows && !error && <Skeleton />}
      {rows?.length === 0 && <p className="card empty">No errors reported.</p>}
      {rows?.map((r) => (
        <article key={`${r.kind}${r.page}${r.message}`} className="card">
          <b className="break-words">{r.kind === "slow" ? "Slow: " : ""}{r.message}</b>
          <p>{r.page} · {r.times} times · {r.people} {r.people === 1 ? "person" : "people"}</p>
          <p className="muted break-words">Last {new Date(r.last).toLocaleString()} · {r.agent}</p>
        </article>
      ))}
    </>
  );
}

export default function Page() {
  return <AdminShell perm="admin"><Errors /></AdminShell>;
}
