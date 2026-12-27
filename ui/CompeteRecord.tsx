"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Art from "./Art";
import RankHistory from "./RankHistory";
import Skeleton from "./Skeleton";
import { FORMATS, MODES, place, type Home } from "@/lib/arena";
import { rpc } from "@/lib/supabase";

/** This season's match record and the last matches played. */
export default function CompeteRecord() {
  const [home, setHome] = useState<Home | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { rpc<Home>("arena_home").then(setHome, (e) => setError(e.message)); }, []);
  if (!home) return error ? <p className="error" role="alert">{error}</p> : <Skeleton />;
  const r = home.rating;
  return (
    <>
      <section className="card space-y-2">
        <h2 className="font-semibold">Ranked matches this season</h2>
        <div className="grid grid-cols-3 text-center">
          {[["Played", r?.games ?? 0], ["Won", r?.wins ?? 0], ["Win rate", r?.games ? `${Math.round((100 * r.wins) / r.games)}%` : "–"]].map(([k, v]) => <div key={k}><div className="stat">{v}</div><div className="muted text-xs">{k}</div></div>)}
        </div>
      </section>
      <RankHistory />
      <section className="card">
        <h2 className="font-semibold">Recent matches</h2>
        {!home.history.length && <><Art kind="matches" /><p className="muted text-center empty">No matches yet.</p></>}
        {home.history.slice(0, 10).map((h) => (
          <Link key={h.id} href={`/arena/match?id=${h.id}`} className="flex justify-between gap-3 min-h-11 items-center border-t py-1" style={{ borderColor: "var(--line)" }}>
            <span className="min-w-0 truncate">{MODES[h.mode][0]}<span className="muted block text-xs">{FORMATS[h.format][0]} · {h.scope_name ?? "Mixed"} · {new Date(h.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span></span>
            <span className="text-right shrink-0"><b>{h.placement && (h.mode === "ffa" || h.mode === "private" && h.placement > 2) ? place(h.placement) : h.outcome === "win" ? "Won" : h.outcome === "draw" ? "Draw" : "Lost"}</b><span className="muted block text-xs">{h.score} points{!!h.delta && ` · ${h.delta > 0 ? "+" : ""}${h.delta}`}</span></span>
          </Link>
        ))}
      </section>
    </>
  );
}
