"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Shell from "@/shell/Shell";
import Icon from "@/ui/Icon";
import Rich from "@/ui/Rich";
import Skeleton from "@/ui/Skeleton";
import { rpc } from "@/lib/supabase";

type Done = { at: string; ok: boolean; stem: string };

function History() {
  const [rows, setRows] = useState<Done[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { rpc<Done[]>("revision_history").then(setRows, (e) => setError(e.message)); }, []);
  return (
    <div className="rv-sub">
      <div className="rv-back">
        <Link href="/revise" aria-label="Back to Revision">←</Link>
        <h1>Revision History</h1>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {!rows && !error && <Skeleton />}
      {rows?.length === 0 && <p className="rv-box rv-note">Questions you get wrong and try again will be listed here.</p>}
      {!!rows?.length && (
        <ul className="rv-box">
          {rows.map((r, i) => (
            <li key={i}>
              <span aria-label={r.ok ? "Correct" : "Wrong"} className="rv-mark" data-ok={r.ok ? "1" : undefined}><Icon name={r.ok ? "check" : "cross"} /></span>
              <span><Rich text={r.stem} /><small>{new Date(r.at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" })}</small></span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function Page() {
  return <Shell><History /></Shell>;
}
