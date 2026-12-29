/* eslint-disable @next/next/no-img-element */
"use client";
import Skeleton from "@/ui/Skeleton";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Shell from "@/shell/Shell";
import type { SessionRow } from "@/ui/SessionList";
import { rpc } from "@/lib/supabase";
import { Glyph, Hero, PATHS, Retry } from "@/modules/play/parts";

const FILTERS = ["All", "Unfinished", "Finished"] as const;

function History() {
  const [rows, setRows] = useState<SessionRow[] | null>(null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const [error, setError] = useState("");
  const load = useCallback(() => { setError(""); rpc<SessionRow[]>("my_sessions").then(setRows, (e) => setError(e.message)); }, []);
  useEffect(load, [load]);
  const shown = (rows ?? []).filter((r) => filter === "All" || r.finished === (filter === "Finished"));
  return (
    <div className="tp pl">
      <Hero title="History" text="Track your exam attempts & performance" art="history" />
      <Link href="/exams" className="pl-link">Exam attempts are under Exams</Link>
      <div className="pl-tabs" role="group" aria-label="Filter">
        {FILTERS.map((f) => <button type="button" key={f} className="tp-chip" aria-pressed={filter === f} onClick={() => setFilter(f)}>{f}</button>)}
      </div>
      {error && <Retry error={error} retry={load} />}
      {!rows && !error && <Skeleton />}
      {rows && !shown.length && <p className="tp-card">No tests here yet. <Link href="/practice" className="underline">Start practising</Link></p>}
      {shown.map((r) => (
        <Link key={r.id} href={`/session?id=${r.id}`} className="tp-card pl-row">
          <span className="pl-badge" aria-hidden="true"><Glyph d={PATHS.clock} size={24} /></span>
          <span className="pl-grow">
            <b>{r.mode === "tutor" ? "Tutor" : "Timed"} · {r.total} questions</b>
            <small>{new Date(r.created_at).toLocaleString()}</small>
          </span>
          <span className={`pl-score ${r.finished ? "" : "pl-resume"}`}>{r.finished ? `${r.correct}/${r.total}` : "Resume"}</span>
        </Link>
      ))}
      {!!rows?.length && <p className="tp-note">Your latest 30 tests.</p>}
    </div>
  );
}

export default function Page() {
  return <Shell><History /></Shell>;
}
