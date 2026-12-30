"use client";
import Icon, { Glyph } from "./Icon";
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
      <div className="flex justify-between gap-2"><b>Level {p.level} {Array.from({ length: prestige(p.level) }, (_, i) => <Icon key={i} name="star" label="prestige star" />)}</b><span className="muted">{g.into} / {g.need} XP</span></div>
      <div className="bar my-1" role="progressbar" aria-label="Progress to next level" aria-valuenow={g.percent} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${g.percent}%` }} /></div>
    </>
  );
}

/** Settles missions and XP, then links to Rewards. */
export default function LevelCard({ bright }: { bright?: boolean }) {
  const [p, setP] = useState<Progression | null>(null);
  const [failed, setFailed] = useState(false);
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
      const keys = [...(progress?.badges ?? [])].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 3).map((b) => b.key);
      if (keys.length) {
        const { data } = await supabase.from("achievements").select("key,name,icon").in("key", keys);
        setRecent(keys.flatMap((k) => data?.find((a) => a.key === k) ?? []));
      }
      // Shown together with the badges, so the card grows only once.
      if (progress) setP({ ...progress, leveled_up: progress.leveled_up || (!!quests && progress.level > quests.level_before) });
      else setFailed(true);
      try { localStorage.setItem("badgeRow", keys.length ? "1" : "0"); } catch {}
    })();
  }, []);
  // Home keeps the card's place while it loads, so what is below does not jump.
  if (!p) {
    let badges = true;
    try { badges = localStorage.getItem("badgeRow") !== "0"; } catch {}
    return bright && !failed ? <div className={`hb-navy hb-level ${badges ? "min-h-[127px]" : "min-h-[84px]"}`} aria-hidden="true" /> : null;
  }
  const g = levelProgress(p.xp, p.level, p.step);
  if (bright) return (
    <>
      <Link href="/rewards" className="hb-navy hb-level">
        <div className="hb-level-main">
          <div className="hb-row">
            <img src="/home/trophy.webp" alt="" width={22} height={27} />
            <b className="hb-level-name">Level {p.level} {Array.from({ length: prestige(p.level) }, (_, i) => <Icon key={i} name="star" label="prestige star" />)}</b>
            <span className="ml-auto">{g.into} / {g.need} XP</span>
          </div>
          <div className="hb-bar" role="progressbar" aria-label="Progress to next level" aria-valuenow={g.percent} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${g.percent}%` }} /></div>
          <div className="hb-row justify-between">
            <span>+{p.today_xp} XP today{p.multiplier > 100 && ` · ×${p.multiplier / 100} streak bonus`}{gained > 0 && <b className="xp-gain ml-2" role="status">+{gained} XP</b>}</span>
            <span className="hb-soft">{p.badges.length} {p.badges.length === 1 ? "badge" : "badges"} →</span>
          </div>
        </div>
        <img className="hb-emblem" src="/home/level-emblem.webp" alt="" width={66} height={55} />
        {recent.length > 0 && (
          <p className="hb-chips"><span><Icon name="star" size={13} /> Recent Achievements:</span>{recent.map((a, i) => <span key={a.key} className="hb-chip" data-tone={i}><Glyph g={a.icon} size={14} /> {a.name}</span>)}</p>
        )}
      </Link>
      <Celebrate data={p} missions={q?.new} />
    </>
  );
  return (
    <>
      <Link href="/rewards" className="card card-hero block">
        <LevelBar p={p} />
        {gained > 0 && <p className="xp-gain" role="status">+{gained} XP</p>}
        <div className="muted flex justify-between"><span>+{p.today_xp} XP today{p.multiplier > 100 && ` · ×${p.multiplier / 100} streak bonus`}</span><span>{p.badges.length} badges →</span></div>
        {recent.length > 0 && <p className="text-sm mt-1">Recent: {recent.map((a) => <span key={a.key} className="mr-2"><Glyph g={a.icon} size={14} /> {a.name}</span>)}</p>}
      </Link>
      <Celebrate data={p} missions={q?.new} />
    </>
  );
}
