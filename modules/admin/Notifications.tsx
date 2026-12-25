"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import AdminShell from "@/shell/AdminShell";
import { rpc } from "@/lib/supabase";
import { KINDS } from "@/lib/notify";

type Data = { subscribers: number; off: string[]; stats: Record<string, { sent: number; read: number }> };

function Notifications() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => rpc<Data>("admin_notifications").then(setData, (e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);

  return (
    <>
      <h1 className="text-2xl font-bold">Notifications</h1>
      <p className="muted">Turn a kind off for everyone, and see how many were read in the last 7 days. To send your own message, use <Link href="/admin/announcements" className="underline">Announcements</Link>.</p>
      {error && <p className="error" role="alert">{error}</p>}
      {data && <p className="card">{data.subscribers} {data.subscribers === 1 ? "person has" : "people have"} turned on phone notifications.</p>}
      {data && Object.entries(KINDS).map(([kind, label]) => {
        const s = data.stats[kind];
        return (
          <label key={kind} className="card flex items-center gap-3 cursor-pointer">
            <input type="checkbox" checked={!data.off.includes(kind)} onChange={async (e) => {
              setError("");
              try { await rpc("admin_set_notification", { p_kind: kind, p_enabled: e.target.checked }); } catch (err) { setError((err as Error).message); }
              load();
            }} />
            <span>{label}<span className="muted block">{s ? `${s.sent} created · ${s.read} read` : "None in the last 7 days"}</span></span>
          </label>
        );
      })}
    </>
  );
}

export default function Page() {
  return <AdminShell perm="admin"><Notifications /></AdminShell>;
}
