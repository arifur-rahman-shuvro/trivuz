/* eslint-disable @next/next/no-img-element */
"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { rpc, supabase } from "@/lib/supabase";
import { levelProgress, prestige, type Badge, type Progression } from "@/lib/xp";
import { Glyph, PATHS } from "@/modules/play/parts";

type Rank = { mine: { rank: number; listed: boolean } | null };
const ROMAN = ["I", "II", "III", "IV", "V"];
const More = ({ href, children }: { href: string; children: string }) => <Link href={href} className="ms-more">{children} <Glyph d={PATHS.arrow} size={15} /></Link>;

/** Level, XP, rank, badges and trophies on the profile. */
export default function Showcase() {
  const [p, setP] = useState<Progression | null>(null);
  const [rank, setRank] = useState<Rank["mine"]>(null);
  const [badges, setBadges] = useState<Badge[]>([]);
  const [open, setOpen] = useState("");
  useEffect(() => {
    rpc<Progression>("my_progression").then((x) => {
      setP(x);
      rpc<Rank>("leaderboard", { p_metric: "xp", p_period: "all" }).then((r) => setRank(r.mine), () => {});
    }, () => {});
    supabase.from("achievements").select("*").order("position").then(({ data }) => setBadges((data ?? []) as Badge[]));
  }, []);
  if (!p) return null;
  const g = levelProgress(p.xp, p.level, p.step);
  const won = p.badges.flatMap((w) => { const b = badges.find((x) => x.key === w.key); return b ? [{ ...w, b }] : []; }).sort((a, b) => b.at.localeCompare(a.at));
  // One tile for each family: the highest tier reached.
  const best = won.filter((w) => !won.some((o) => o.b.metric === w.b.metric && o.b.tier > w.b.tier)).slice(0, 6);
  const picked = best.find((w) => w.key === open);
  const trophies = won.filter((w) => w.b.tier === 5);
  return (
    <>
      <section className="tp-card ms-level" aria-label="Level">
        <img src="/myspace/level.webp" alt="" width={110} height={91} />
        <div>
          <p className="ms-lv"><b>Level {p.level}{prestige(p.level) > 0 && ` ${"★".repeat(prestige(p.level))}`}</b><span>{g.into} / {g.need} XP</span></p>
          <div className="ms-bar" role="progressbar" aria-label="Progress to next level" aria-valuenow={g.percent} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${g.percent}%` }} /></div>
          <p className="tp-note">{p.xp} XP in total{rank && ` · ${rank.listed ? "rank" : "would rank"} #${rank.rank} by XP`}</p>
        </div>
      </section>
      <section className="tp-card">
        <div className="ms-head"><h2>Achievements <span className="tp-note">({won.length})</span></h2><More href="/rewards">View all</More></div>
        {!won.length && <p className="tp-note">Your badges will show here.</p>}
        <div className="ms-badges">
          {best.map((w) => (
            <button key={w.key} type="button" aria-expanded={open === w.key} onClick={() => setOpen(open === w.key ? "" : w.key)}>
              <img src={`/myspace/badges/${w.b.metric}.webp`} alt="" width={74} height={80} loading="lazy" />
              <span>{w.b.name}</span>
            </button>
          ))}
        </div>
        {picked && (
          <p className="ms-picked" role="status">
            <b>{picked.b.name}</b> · Tier {ROMAN[picked.b.tier - 1]} of V<br />
            {picked.b.threshold} {picked.b.unit} · +{picked.b.xp} XP · earned {new Date(picked.at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
          </p>
        )}
      </section>
      <section className="tp-card ms-cabinet">
        <div className="ms-head"><h2>Trophy cabinet</h2><More href="/rewards">Explore</More></div>
        <p className="tp-note">{trophies.length ? trophies.map((w) => w.b.name).join(" · ") : "Reach the Diamond tier of any badge to win a trophy."}</p>
        <img src="/myspace/cabinet.webp" alt="" width={360} height={232} loading="lazy" />
        <Link href="/rewards" className="ms-wide">All badges, skills and style <Glyph d={PATHS.chevron} /></Link>
      </section>
    </>
  );
}
