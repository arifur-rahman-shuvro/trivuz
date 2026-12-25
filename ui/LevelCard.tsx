"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Celebrate from "./Celebrate";
import { rpc, supabase } from "@/lib/supabase";
import { levelProgress, prestige, type Progression } from "@/lib/xp";
import type { Quests } from "@/lib/quests";

export function LevelBar({ p }: { p: Progression }) {
  const g = levelProgress(p.xp, p.level, p.step);
  return (
    <>
      <div className="flex justify-between gap-2"><b>Level {p.level} {"★".repeat(prestige(p.level))}</b><span className="muted">{g.into} / {g.need} XP</span></div>
      <div className="bar my-1" role="progressbar" aria-label="Progress to next level" aria-valuenow={g.percent} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${g.percent}%` }} /></div>
    </>
  );
}

/** Settles missions and XP, then links to Quests and Rewards. */
export default function LevelCard() {
  const [p, setP] = useState<Progression | null>(null);
  const [q, setQ] = useState<Quests | null>(null);
  const [recent, setRecent] = useState<{ key: string; name: string; icon: string }[]>([]);
  const [gained, setGained] = useState(0);
  // XP earned since this device last showed the card.
  useEffect(() => {
    if (!p) return;
    try {
      const before = Number(localStorage.getItem("seenXp") ?? p.xp);
      localStorage.setItem("seenXp", String(p.xp));
      if (p.xp > before) setGained(p.xp - before);
    } catch {}
  }, [p]);
  useEffect(() => {
    (async () => {
      const quests = await rpc<Quests>("my_quests").catch(() => null);
      const progress = await rpc<Progression>("my_progression").catch(() => null);
      setQ(quests);
      if (progress) setP({ ...progress, leveled_up: progress.leveled_up || (!!quests && progress.level > quests.level_before) });
      const keys = [...(progress?.badges ?? [])].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 3).map((b) => b.key);
      if (keys.length) {
        const { data } = await supabase.from("achievements").select("key,name,icon").in("key", keys);
        setRecent(keys.flatMap((k) => data?.find((a) => a.key === k) ?? []));
      }
    })();
  }, []);
  if (!p) return null;
  const daily = q?.active.filter((m) => m.period === "daily") ?? [];
  return (
    <>
      <Link href="/rewards" className="card card-hero block">
        <LevelBar p={p} />
        {gained > 0 && <p className="xp-gain" role="status">+{gained} XP</p>}
        <div className="muted flex justify-between"><span>+{p.today_xp} XP today{p.multiplier > 100 && ` · ×${p.multiplier / 100} streak bonus`}</span><span>{p.badges.length} badges →</span></div>
        {recent.length > 0 && <p className="text-sm mt-1">Recent: {recent.map((a) => `${a.icon} ${a.name}`).join(" · ")}</p>}
      </Link>
      <div className="grid grid-cols-2 gap-2">
        <Link href="/arena" className="btn !px-1 text-center">⚔️ Arena</Link>
        <Link href="/quests" className="btn !px-1 text-center whitespace-nowrap">🎯 Quests {daily.length > 0 && `${daily.filter((m) => m.done).length}/${daily.length}`}</Link>
        <Link href="/quests?tab=bosses" className="btn !px-1 text-center">🐉 Boss</Link>
        <Link href="/ranks" className="btn !px-1 text-center">🏆 Ranks</Link>
        <Link href="/tournaments" className="btn col-span-2">🥇 Tournaments</Link>
      </div>
      <Celebrate data={p} missions={q?.new} />
    </>
  );
}
