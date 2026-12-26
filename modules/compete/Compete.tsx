"use client";
import Link from "next/link";
import Shell from "@/shell/Shell";
import LevelCard from "@/ui/LevelCard";

const PLACES = [
  ["/arena", "⚔️ Arena", "Battle another student on the same questions, live."],
  ["/tournaments", "🥇 Tournaments", "Timed rounds with a ranked result."],
  ["/ranks", "🏆 Leaderboards", "See where you stand."],
  ["/quests", "🎯 Quests", "Daily and weekly goals."],
  ["/quests?tab=bosses", "🐉 Boss battles", "Beat a hard set with limited lives."],
];

function Compete() {
  return (
    <>
      <h1 className="text-2xl font-bold">Compete</h1>
      <LevelCard />
      {PLACES.map(([href, title, about]) => (
        <Link key={href} href={href} className="card block">
          <b>{title} →</b>
          <span className="muted block">{about}</span>
        </Link>
      ))}
    </>
  );
}

export default function Page() {
  return <Shell><Compete /></Shell>;
}
