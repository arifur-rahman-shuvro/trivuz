"use client";
import Skeleton from "@/ui/Skeleton";
import { useCallback, useEffect, useState } from "react";
import AdminShell from "@/shell/AdminShell";
import { useMe } from "@/shell/Shell";
import { rpc } from "@/lib/supabase";
import { can } from "@/lib/roles";

type Source = { source: string; n: number; published: number };

function Sources() {
  const rename = can(useMe().role, "review");
  const [rows, setRows] = useState<Source[] | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => rpc<Source[]>("admin_sources").then(setRows, (e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);

  return (
    <>
      <h1 className="text-2xl font-bold">Question sources</h1>
      <p className="muted">Where questions came from, taken from the “source” field. Renaming fixes the spelling everywhere; giving two sources the same name merges them.</p>
      {error && <p className="error" role="alert">{error}</p>}
      {!rows && !error && <Skeleton />}
      {rows?.length === 0 && <p className="card muted empty">No questions yet.</p>}
      {rows?.map((r) => (
        <article key={r.source} className="card flex justify-between items-center gap-3">
          <div className="min-w-0"><b className="break-words">{r.source || "No source given"}</b><p className="muted">{r.n} questions · {r.published} published</p></div>
          {rename && (
            <button className="btn" onClick={async () => {
              const next = prompt(r.source ? "New name for this source" : "Source for questions that have none", r.source)?.trim();
              if (!next || next === r.source) return;
              setError("");
              try { await rpc("admin_rename_source", { p_old: r.source, p_new: next }); } catch (e) { setError((e as Error).message); }
              load();
            }}>Rename</button>
          )}
        </article>
      ))}
    </>
  );
}

export default function Page() {
  return <AdminShell perm="content"><Sources /></AdminShell>;
}
