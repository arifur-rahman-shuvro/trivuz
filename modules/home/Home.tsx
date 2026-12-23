"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Shell, { useMe } from "@/shell/Shell";
import { rpc } from "@/lib/supabase";
import { summarize, type Rev } from "@/lib/revision";
import SessionList, { type SessionRow as Row } from "@/ui/SessionList";

function Home() {
  const me = useMe();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [due, setDue] = useState(0);
  useEffect(() => {
    rpc<Row[]>("my_sessions").then(setRows, (e) => setError(e.message));
    rpc<Rev[]>("my_revision").then((r) => setDue(summarize(r).due), () => {});
  }, []);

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
      {due > 0 && <Link href="/revise" className="card block chip-on"><b>{due} {due === 1 ? "question" : "questions"} due for revision today →</b></Link>}
      <div className="grid grid-cols-2 gap-3">
        <Link href="/practice" className="btn">New test</Link>
        <Link href="/revise" className="btn">Revise mistakes</Link>
      </div>
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Recent tests</h2>
        {!!rows?.length && <Link href="/history" className="muted underline min-h-11 content-center">See all</Link>}
      </div>
      {error && <p className="error">{error}</p>}
      {rows && rows.length === 0 && <p className="muted">No tests yet.</p>}
      <SessionList rows={rows?.slice(0, 3) ?? []} />
    </>
  );
}

export default function Page() {
  return <Shell><Home /></Shell>;
}
