"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Shell from "@/shell/Shell";
import RankHistory from "@/ui/RankHistory";
import { MODES, place, type Home } from "@/lib/arena";
import { rpc } from "@/lib/supabase";
import { ARROW, MODE_CARDS, art } from "./art";

const MORE = [
  ["/room", "play/shield-lock", "Private Room", "Create or join a room"],
  ["/arena?mode=team", "compete/friends", "2v2 Team", "Play with a teammate"],
  ["/arena?mode=ffa", "compete/gamepad", "Free-for-all", "3 or 4 players"],
  ["/quests?tab=bosses", "compete/flame", "Boss battles", "Limited lives"],
  ["/tournaments", "practice/trophy", "Tournaments", "Timed events"],
  ["/ranks", "practice/i-cup", "Leaderboards", "Where you stand"],
  ["/quests", "compete/quest", "Quests", "Daily and weekly"],
] as const;

function More() {
  const [arena, setArena] = useState<Home | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { rpc<Home>("arena_home").then(setArena, (e) => setError(e.message)); }, []);
  const rows = [...MODE_CARDS.map((m) => [m.href, m.icon, m.name.join(" "), m.about] as const), ...MORE];
  return (
    <div className="cp-more">
      <div className="cp-back">
        <Link href="/compete" aria-label="Back to Compete">←</Link>
        <h1>All modes</h1>
      </div>
      <ul className="cp-box">
        {rows.map(([href, icon, name, about]) => (
          <li key={href}><Link href={href} className="cp-row">{art(icon)}<span><b>{name}</b><small>{about}</small></span>{ARROW}</Link></li>
        ))}
      </ul>
      {error && <p className="error" role="alert">{error}</p>}
      <RankHistory />
      <section className="cp-box">
        <h2>Recent matches</h2>
        {arena && !arena.history.length && <p className="cp-empty">No matches yet.</p>}
        {!arena && !error && <p className="cp-empty">Loading…</p>}
        {arena?.history.slice(0, 5).map((m) => (
          <Link key={m.id} href={`/arena/match?id=${m.id}`} className="cp-row">
            <span><b>{m.scope_name ?? "Mixed"}</b><small>{MODES[m.mode][0]} · {m.correct}/{m.total} right</small></span>
            <em>{m.outcome === "win" ? "Won" : m.outcome === "loss" ? "Lost" : m.outcome === "draw" ? "Draw" : m.placement ? place(m.placement) : "–"}</em>
          </Link>
        ))}
      </section>
    </div>
  );
}

export default function Page() {
  return <Shell><More /></Shell>;
}
