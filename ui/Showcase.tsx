"use client";
import Icon, { Glyph } from "./Icon";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LevelBar } from "./LevelCard";
import { rpc, supabase } from "@/lib/supabase";
import type { Badge, Progression } from "@/lib/xp";

type Rank = { mine: { rank: number; listed: boolean } | null };

/** Level, XP, rank, badges and trophies on the profile. */
export default function Showcase() {
  const [p, setP] = useState<Progression | null>(null);
  const [rank, setRank] = useState<Rank["mine"]>(null);
  const [badges, setBadges] = useState<Badge[]>([]);
  useEffect(() => {
    rpc<Progression>("my_progression").then((x) => {
      setP(x);
      rpc<Rank>("leaderboard", { p_metric: "xp", p_period: "all" }).then((r) => setRank(r.mine), () => {});
    }, () => {});
    supabase.from("achievements").select("*").order("position").then(({ data }) => setBadges((data ?? []) as Badge[]));
  }, []);
  if (!p) return null;
  const won = p.badges.map((w) => ({ ...w, b: badges.find((b) => b.key === w.key) })).filter((w) => w.b).sort((a, b) => b.at.localeCompare(a.at));
  const trophies = won.filter((w) => w.b!.tier === 5);
  return (
    <section className="card space-y-2">
      <LevelBar p={p} />
      <p>{p.xp} XP in total{rank && ` · ${rank.listed ? "rank" : "would rank"} #${rank.rank} by XP`}</p>
      <h2 className="font-semibold">Achievements <span className="muted">({won.length})</span></h2>
      {!won.length && <p className="muted">Your badges will show here.</p>}
      <ul className="flex flex-wrap gap-2">{won.slice(0, 8).map((w) => <li key={w.key} className="border rounded-lg px-2 py-1 text-sm" style={{ borderColor: "var(--line)" }}><Glyph g={w.b!.icon} /> {w.b!.name}</li>)}</ul>
      <h2 className="font-semibold">Trophy cabinet</h2>
      {trophies.length ? <p className="text-lg"><Icon name="trophy" /> {trophies.map((w) => w.b!.name).join(" · ")}</p> : <p className="muted">Reach the Diamond tier of any badge to win a trophy.</p>}
      <Link href="/rewards" className="btn w-full">All badges, skills and style</Link>
    </section>
  );
}
