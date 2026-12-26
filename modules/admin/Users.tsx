"use client";
import Skeleton from "@/ui/Skeleton";
import { useCallback, useEffect, useState } from "react";
import AdminShell from "@/shell/AdminShell";
import { useMe } from "@/shell/Shell";
import { rpc } from "@/lib/supabase";
import { ROLE_LABELS, type Role } from "@/lib/roles";

type User = { id: string; display_name: string; email: string; role: Role; level: string | null; created_at: string; last_active: string | null; answered: number; suspended_at: string | null; suspended_reason: string | null };

function Users() {
  const me = useMe();
  const [search, setSearch] = useState("");
  const [only, setOnly] = useState("all");
  const [users, setUsers] = useState<User[] | null>(null);
  const [error, setError] = useState("");
  const load = useCallback((q: string) => rpc<User[]>("admin_users", { p_search: q }).then(setUsers, (e) => setError(e.message)), []);
  useEffect(() => { const t = setTimeout(() => load(search), 300); return () => clearTimeout(t); }, [search, load]);

  async function run(name: string, args: Record<string, unknown>) {
    setError("");
    try {
      await rpc(name, args);
    } catch (e) {
      setError((e as Error).message);
    }
    load(search);
  }
  const shown = users?.filter((u) => only === "all" || (only === "staff" ? u.role !== "student" : !!u.suspended_at)) ?? [];

  return (
    <>
      <h1 className="text-2xl font-bold">Users and roles</h1>
      <input className="input" type="search" placeholder="Search name or email" aria-label="Search users" value={search} onChange={(e) => setSearch(e.target.value)} />
      <div className="flex gap-2">
        {[["all", "All"], ["staff", "Staff"], ["suspended", "Suspended"]].map(([v, l]) => <button key={v} className={`btn flex-1 ${only === v ? "chip-on" : ""}`} aria-pressed={only === v} onClick={() => setOnly(v)}>{l}</button>)}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {!users && !error && <Skeleton />}
      {users && <p className="muted">{shown.length} shown (newest 100 at most)</p>}
      {shown.map((u) => (
        <article key={u.id} className="card space-y-2">
          <div className="flex justify-between gap-3">
            <div className="min-w-0"><b>{u.display_name}</b>{u.id === me.id && " (you)"}<div className="muted break-all">{u.email}</div></div>
            <span className="muted whitespace-nowrap">{u.level ?? "–"}</span>
          </div>
          <p className="muted">Joined {new Date(u.created_at).toLocaleDateString()} · {u.answered} answered · {u.last_active ? `active ${new Date(u.last_active).toLocaleDateString()}` : "not active yet"}</p>
          {u.suspended_at && <p className="error">Suspended: {u.suspended_reason}</p>}
          {u.id !== me.id && (
            <div className="flex gap-2 flex-wrap items-center">
              {me.role === "admin" ? (
                <select className="input !w-auto" aria-label={`Role of ${u.display_name}`} value={u.role} onChange={(e) => {
                  const role = e.target.value as Role;
                  if (confirm(`Make ${u.display_name} (${u.email}) a ${ROLE_LABELS[role]}?`)) run("admin_set_role", { p_user: u.id, p_role: role });
                }}>
                  {Object.entries(ROLE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              ) : <span className="muted">{ROLE_LABELS[u.role]}</span>}
              {(me.role === "admin" || u.role === "student") && (
                <button className="btn" onClick={() => {
                  if (u.suspended_at) return run("admin_set_suspended", { p_user: u.id, p_suspended: false });
                  const reason = prompt(`Why suspend ${u.display_name}? They will see this.`)?.trim();
                  if (reason) run("admin_set_suspended", { p_user: u.id, p_suspended: true, p_reason: reason });
                }}>{u.suspended_at ? "Restore" : "Suspend"}</button>
              )}
            </div>
          )}
        </article>
      ))}
    </>
  );
}

export default function Page() {
  return <AdminShell perm="users"><Users /></AdminShell>;
}
