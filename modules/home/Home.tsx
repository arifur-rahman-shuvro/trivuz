"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Shell, { useMe } from "@/shell/Shell";
import { rpc } from "@/lib/supabase";

type Row = { id: string; mode: string; created_at: string; finished: boolean; total: number; answered: number; correct: number | null };

function Home() {
  const me = useMe();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { rpc<Row[]>("my_sessions").then(setRows, (e) => setError(e.message)); }, []);

  const scored = (rows ?? []).filter((r) => r.correct !== null);
  const answered = scored.reduce((n, r) => n + r.answered, 0);
  const correct = scored.reduce((n, r) => n + r.correct!, 0);

  return (
    <>
      <h1 className="text-2xl font-bold">Hello, {me.display_name}</h1>
      <div className="grid grid-cols-3 gap-3">
        {[["Tests", rows?.length ?? "–"], ["Answered", answered], ["Accuracy", answered ? Math.round((100 * correct) / answered) + "%" : "–"]].map(([k, v]) => (
          <div key={k} className="card"><div className="muted">{k}</div><div className="text-2xl font-bold">{v}</div></div>
        ))}
      </div>
      <p className="muted">Based on your latest 30 tests.</p>
      {rows?.find((r) => !r.finished) && (
        <Link href={`/session?id=${rows.find((r) => !r.finished)!.id}`} className="btn btn-primary w-full">Continue your last test</Link>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Link href="/qbank" className="btn">New test</Link>
        <Link href="/revise" className="btn">Revise mistakes</Link>
      </div>
      <h2 className="font-semibold">Recent tests</h2>
      {error && <p className="error">{error}</p>}
      {rows && rows.length === 0 && <p className="muted">No tests yet.</p>}
      <ul className="space-y-2">
        {rows?.map((r) => (
          <li key={r.id}>
            <Link href={`/session?id=${r.id}`} className="card flex justify-between gap-3">
              <span>
                <b>{r.mode === "tutor" ? "Tutor" : "Timed"}</b> · {r.total} questions
                <span className="muted block">{new Date(r.created_at).toLocaleString()}</span>
              </span>
              <span className="text-right">{r.finished ? `${r.correct}/${r.total}` : "Resume"}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function Page() {
  return <Shell><Home /></Shell>;
}
