"use client";
import Skeleton from "@/ui/Skeleton";
import Link from "next/link";
import { useEffect, useState } from "react";
import Shell from "@/shell/Shell";
import SessionList, { type SessionRow } from "@/ui/SessionList";
import { rpc } from "@/lib/supabase";

const FILTERS = ["All", "Unfinished", "Finished"] as const;

function History() {
  const [rows, setRows] = useState<SessionRow[] | null>(null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const [error, setError] = useState("");
  useEffect(() => { rpc<SessionRow[]>("my_sessions").then(setRows, (e) => setError(e.message)); }, []);
  const shown = (rows ?? []).filter((r) => filter === "All" || r.finished === (filter === "Finished"));
  return (
    <>
      <h1 className="text-2xl font-bold">History</h1>
      <Link href="/exams" className="muted underline block">Exam attempts are under Exams</Link>
      <div className="flex gap-2">
        {FILTERS.map((f) => <button key={f} className={`btn flex-1 ${filter === f ? "chip-on" : ""}`} aria-pressed={filter === f} onClick={() => setFilter(f)}>{f}</button>)}
      </div>
      {error && <p className="error">{error}</p>}
      {!rows && !error && <Skeleton />}
      {rows && !shown.length && <p className="muted empty">No tests here yet. <Link href="/practice" className="underline">Start practising</Link></p>}
      <SessionList rows={shown} />
      {!!rows?.length && <p className="muted">Your latest 30 tests.</p>}
    </>
  );
}

export default function Page() {
  return <Shell><History /></Shell>;
}
