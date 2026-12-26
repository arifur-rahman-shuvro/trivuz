"use client";
import { useEffect, useState } from "react";
import RankEmblem from "./RankEmblem";
import { PLACEMENTS, rankOf } from "@/lib/rank";
import { rpc } from "@/lib/supabase";

type Point = { rating: number; at: string };

/** The best rank reached and the rating after recent ranked matches. Nothing shows before the first one. */
export default function RankHistory() {
  const [data, setData] = useState<{ best: Point | null; points: Point[] } | null>(null);
  useEffect(() => { rpc<{ best: Point | null; points: Point[] }>("my_rank_history").then(setData, () => {}); }, []);
  if (!data?.points.length) return null;
  const { best, points } = data;
  const rank = best ? rankOf(best.rating, PLACEMENTS) : null;
  const low = Math.min(...points.map((p) => p.rating)), span = Math.max(20, Math.max(...points.map((p) => p.rating)) - low);
  const line = points.map((p, i) => `${points.length === 1 ? 150 : (i * 300) / (points.length - 1)},${54 - ((p.rating - low) / span) * 48}`).join(" ");
  return (
    <section className="card space-y-2">
      {best && rank && (
        <div className="flex items-center gap-3">
          <RankEmblem rank={rank} size={48} />
          <p>Highest rank: <b>{rank.name}</b><span className="muted block">{best.rating} on {new Date(best.at).toLocaleDateString()}</span></p>
        </div>
      )}
      <h2 className="font-semibold">Rating history</h2>
      <svg viewBox="-4 0 308 60" className="w-full" role="img" aria-label={`Rating over your last ${points.length} ranked matches: from ${points[0].rating} to ${points[points.length - 1].rating}`}>
        <polyline className="emblem-mark" pathLength={1} points={line} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {points.length === 1 && <circle cx="150" cy={line.split(",")[1]} r="3" fill="var(--accent)" />}
      </svg>
      <p className="muted flex justify-between"><span>{points.length} {points.length === 1 ? "match" : "matches"} ago: {points[0].rating}</span><span>Now: {points[points.length - 1].rating}</span></p>
    </section>
  );
}
