"use client";
import Skeleton from "@/ui/Skeleton";
import { useEffect, useState } from "react";
import AdminShell from "@/shell/AdminShell";
import { rpc, supabase } from "@/lib/supabase";
import { describe, type Entry } from "@/lib/audit";

function Audit() {
  const [rows, setRows] = useState<Entry[] | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const [target, setTarget] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let query = supabase.from("audit_log").select("*").order("id", { ascending: false }).limit(200);
    if (target) query = query.eq("target", target);
    query.then(({ data, error }) => (error ? setError(error.message) : setRows(data as Entry[])));
  }, [target]);
  useEffect(() => { rpc<{ id: string; display_name: string }[]>("admin_users", { p_search: "" }).then((u) => setNames(Object.fromEntries(u.map((x) => [x.id, x.display_name]))), () => {}); }, []);

  return (
    <>
      <h1 className="text-2xl font-bold">Audit log</h1>
      <p className="muted">Recorded by the database. Nobody can edit it from the app.</p>
      <select className="input" aria-label="Show" value={target} onChange={(e) => setTarget(e.target.value)}>
        <option value="">Everything</option><option value="questions">Questions</option><option value="profiles">Accounts and roles</option><option value="exams">Exams</option><option value="topics">Topics</option><option value="feature_flags">Settings</option>
      </select>
      {error && <p className="error">{error}</p>}
      {!rows && !error && <Skeleton />}
      {rows?.length === 0 && <p className="muted empty">Nothing recorded yet.</p>}
      <ul className="space-y-2">
        {rows?.map((r) => (
          <li key={r.id} className="card">
            <b>{(r.actor && names[r.actor]) || "A staff member"}</b> {describe(r)}
            <div className="muted">{new Date(r.at).toLocaleString()}</div>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function Page() {
  return <AdminShell perm="admin"><Audit /></AdminShell>;
}
