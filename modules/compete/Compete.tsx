"use client";
import { Confetti } from "@/ui/Celebrate";
import RankEmblem from "@/ui/RankEmblem";
import Link from "next/link";
import { useEffect, useState } from "react";
import Shell from "@/shell/Shell";
import LevelCard from "@/ui/LevelCard";
import Skeleton from "@/ui/Skeleton";
import { PLACEMENTS, nextTier, place, rankOf, type Home } from "@/lib/arena";
import type { Tournament } from "@/lib/tournament";
import RankHistory from "@/ui/RankHistory";
import { rpc } from "@/lib/supabase";

const PLACES = [
  ["/friends", "Friends", "Challenges and rooms"],
  ["/tournaments", "Tournaments", "Timed rounds"],
  ["/ranks", "Leaderboards", "Where you stand"],
  ["/quests", "Quests", "Daily and weekly"],
  ["/quests?tab=bosses", "Boss battles", "Limited lives"],
];

function Compete() {
  const [arena, setArena] = useState<Home | null>(null);
  const [cups, setCups] = useState<Tournament[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    rpc<Home>("arena_home").then(setArena, (e) => setError(e.message));
    rpc<{ items: Tournament[] }>("tournaments_list").then((d) => setCups(d.items), () => {});
  }, []);
  const r = arena?.rating;
  const rank = rankOf(r?.rating ?? 1000, r?.games ?? 0);
  const next = rank ? nextTier(r!.rating) : null;
  // A promotion is celebrated once on this device.
  const [promoted, setPromoted] = useState(false);
  useEffect(() => {
    if (!rank) return;
    try {
      const seen = localStorage.getItem("seenRank");
      setPromoted(seen !== null && rank.from > Number(seen));
      localStorage.setItem("seenRank", String(rank.from));
    } catch {}
  }, [rank]);
  const active = cups.filter((t) => t.status === "running" || t.status === "published")
    .sort((a, b) => Number(b.status === "running") - Number(a.status === "running") || a.starts_at.localeCompare(b.starts_at)).slice(0, 3);
  return (
    <>
      <h1 className="wide-main text-2xl font-bold">Compete</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {!arena && !error && <Skeleton rows={2} />}
      <div className="split"><div className="col">
      {promoted && rank && (
        <section className="card card-hero text-center space-y-2 relative" role="status">
          <Confetti />
          <RankEmblem rank={rank} size={104} className="emblem-in" />
          <h2 className="text-xl font-bold">Promoted to {rank.name}</h2>
          <p className="muted">{rank.about}</p>
        </section>
      )}
      {arena && (
        <section className="card card-hero space-y-3">
          <div className="eyebrow">This season</div>
          <div className="flex items-center gap-4">
            <RankEmblem rank={rank} size={84} className="emblem-in" />
            <div className="min-w-0 flex-1">
              <div className="text-xl font-bold">{rank?.name ?? "Unranked"}</div>
              <p className="muted">{rank ? rank.about : "Your rank appears after placement"}</p>
              {next && <><div className="bar my-1" role="progressbar" aria-label="Progress to next rank" aria-valuemin={0} aria-valuemax={100} aria-valuenow={next.percent}><i style={{ width: `${next.percent}%` }} /></div><p className="muted">{next.need} points to {next.name}</p></>}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div><div className="stat">{r?.games ?? 0}</div><div className="muted">Matches</div></div>
            <div><div className="stat">{r && r.games >= PLACEMENTS ? r.rating : "–"}</div><div className="muted">Rating</div></div>
            <div><div className="stat">{r?.games ? r.wins : "–"}</div><div className="muted">Wins</div></div>
          </div>
          {(r?.games ?? 0) < PLACEMENTS && <p className="muted">Play {PLACEMENTS - (r?.games ?? 0)} more ranked {PLACEMENTS - (r?.games ?? 0) === 1 ? "match" : "matches"} to get a rank.</p>}
          <Link href={arena.live ? `/arena/match?id=${arena.live}` : "/arena"} className="btn btn-primary w-full">{arena.live ? "Rejoin live match" : "Find a match"}</Link>
        </section>
      )}
      {arena && <RankHistory />}
      </div><div className="col">
      {active.length > 0 && (
        <section className="card space-y-1">
          <h2 className="font-semibold">Tournaments</h2>
          {active.map((t) => (
            <Link key={t.id} href={`/tournaments/view?id=${t.id}`} className="flex items-center justify-between gap-3 min-h-11">
              <span>{t.title}<span className="muted block">{t.status === "running" ? "Running now" : `Starts ${new Date(t.starts_at).toLocaleString()}`}{t.registered && " · you are in"}</span></span>
              <span className={`badge ${t.status === "running" ? "badge-live" : ""}`}>{t.status === "running" ? "Live" : "Soon"}</span>
            </Link>
          ))}
        </section>
      )}
      <div className="grid grid-cols-2 gap-3">
        {PLACES.map(([href, title, about]) => (
          <Link key={href} href={href} className="card card-link"><b>{title}</b><span className="muted block">{about}</span></Link>
        ))}
      </div>
      {!!arena?.history.length && (
        <section className="card">
          <h2 className="font-semibold">Recent matches</h2>
          {arena.history.slice(0, 3).map((m) => (
            <Link key={m.id} href={`/arena/match?id=${m.id}`} className="flex justify-between gap-3 min-h-11 items-center">
              <span>{m.scope_name ?? "Mixed"}<span className="muted block">{m.correct}/{m.total} right</span></span>
              <b>{m.outcome === "win" ? "Won" : m.outcome === "loss" ? "Lost" : m.outcome === "draw" ? "Draw" : m.placement ? place(m.placement) : "–"}</b>
            </Link>
          ))}
        </section>
      )}
      <LevelCard />
      </div></div>
    </>
  );
}

export default function Page() {
  return <Shell><Compete /></Shell>;
}
