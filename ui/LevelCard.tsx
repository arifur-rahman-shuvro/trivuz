"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Celebrate from "./Celebrate";
import { rpc } from "@/lib/supabase";
import { levelProgress, prestige, type Progression } from "@/lib/xp";

export function LevelBar({ p }: { p: Progression }) {
  const g = levelProgress(p.xp, p.level, p.step);
  return (
    <>
      <div className="flex justify-between gap-2"><b>Level {p.level} {"★".repeat(prestige(p.level))}</b><span className="muted">{g.into} / {g.need} XP</span></div>
      <div className="bar my-1" role="progressbar" aria-label="Progress to next level" aria-valuenow={g.percent} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${g.percent}%` }} /></div>
    </>
  );
}

/** Adds up newly earned XP and links to Rewards. */
export default function LevelCard() {
  const [p, setP] = useState<Progression | null>(null);
  useEffect(() => { rpc<Progression>("my_progression").then(setP, () => {}); }, []);
  if (!p) return null;
  return (
    <>
      <Link href="/rewards" className="card block">
        <LevelBar p={p} />
        <div className="muted flex justify-between"><span>+{p.today_xp} XP today{p.multiplier > 100 && ` · ×${p.multiplier / 100} streak bonus`}</span><span>{p.badges.length} badges →</span></div>
      </Link>
      <Celebrate data={p} />
    </>
  );
}
