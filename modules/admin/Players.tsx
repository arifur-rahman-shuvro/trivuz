"use client";
import Skeleton from "@/ui/Skeleton";
import { useCallback, useEffect, useState } from "react";
import AdminShell from "@/shell/AdminShell";
import { rpc } from "@/lib/supabase";

type Data = {
  reports: { id: number; target: string; name: string; avatar: string | null; reason: string; note: string; by: string; at: string }[];
  hidden: { id: string; name: string }[];
  ranked: { id: string; name: string; xp: number }[];
};

function Players() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => rpc<Data>("admin_players").then(setData, (e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);
  async function act(id: string, action: string, question?: string) {
    if (question && !confirm(question)) return;
    setError("");
    try { await rpc("admin_player", { p_user: id, p_action: action }); } catch (e) { setError((e as Error).message); }
    load();
  }

  return (
    <>
      <h1 className="text-2xl font-bold">Players and ranks</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {!data && !error && <Skeleton />}
      {data && (
        <>
          <h2 className="font-semibold text-lg">Player reports ({data.reports.length})</h2>
          {!data.reports.length && <p className="card muted empty">No open reports.</p>}
          {data.reports.map((r) => (
            <article key={r.id} className="card space-y-2">
              <div><b className="break-words">{r.avatar} {r.name}</b><p>Reported for: {r.reason}{r.note && ` · ${r.note}`}</p><p className="muted">By {r.by} on {new Date(r.at).toLocaleDateString()}</p></div>
              <div className="flex flex-wrap gap-2">
                <button className="btn" onClick={() => act(r.target, "reset", `Reset ${r.name}'s name and picture?`)}>Reset name and picture</button>
                <button className="btn" onClick={() => act(r.target, "hide", `Remove ${r.name} from the leaderboard?`)}>Hide from ranks</button>
                <button className="btn" onClick={() => act(r.target, "dismiss")}>Dismiss</button>
              </div>
            </article>
          ))}
          <p className="muted">To stop someone using the app at all, suspend them in Users and roles.</p>
          <h2 className="font-semibold text-lg">Leaderboard</h2>
          <section className="card">
            <h3 className="font-semibold">Hidden from ranks</h3>
            {!data.hidden.length && <p className="muted">Nobody.</p>}
            {data.hidden.map((p) => <div key={p.id} className="flex justify-between items-center gap-3 py-1"><span>{p.name}</span><button className="btn" onClick={() => act(p.id, "show")}>Put back</button></div>)}
          </section>
          <section className="card">
            <h3 className="font-semibold">Listed students by total XP</h3>
            {!data.ranked.length && <p className="muted empty">No student has turned the leaderboard on yet.</p>}
            {data.ranked.map((p) => <div key={p.id} className="flex justify-between items-center gap-3 py-1"><span className="flex-1 min-w-0 truncate">{p.name}</span><span className="muted">{p.xp} XP</span><button className="btn" onClick={() => act(p.id, "hide", `Remove ${p.name} from the leaderboard?`)}>Hide</button></div>)}
          </section>
        </>
      )}
    </>
  );
}

export default function Page() {
  return <AdminShell perm="users"><Players /></AdminShell>;
}
