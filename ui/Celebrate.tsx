"use client";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { feedback } from "@/lib/feedback";
import { TIERS, type Badge, type Progression } from "@/lib/xp";

/** Shown once, when a level or badge has just been earned. */
export default function Celebrate({ data, missions }: { data: Progression; missions?: string[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [badges, setBadges] = useState<Badge[]>([]);
  useEffect(() => {
    if (!data.leveled_up && !data.new.length && !missions?.length) return;
    (data.new.length ? supabase.from("achievements").select("*").in("key", data.new) : Promise.resolve({ data: [] })).then(({ data: rows }) => {
      setBadges((rows ?? []) as Badge[]);
      if (!dialog.current?.open) {
        dialog.current?.showModal();
        feedback("win");
      }
    });
  }, [data, missions]);
  return (
    <dialog ref={dialog} className="sheet" aria-label="New reward">
      <div className="confetti" aria-hidden="true">
        {Array.from({ length: 24 }, (_, i) => <i key={i} style={{ left: `${(i * 41) % 100}%`, background: ["#f5b301", "#e0457b", "#2b9d63", "#3b82f6", "#8b5cf6"][i % 5], animationDelay: `${(i % 8) * 90}ms` }} />)}
      </div>
      <div className="relative p-5 text-center space-y-3">
        {data.leveled_up && <div className="pop"><div className="text-5xl">🎉</div><h2 className="text-2xl font-bold">Level {data.level}</h2></div>}
        {missions?.map((m) => <p key={m} className="pop font-semibold">✅ Mission complete: {m}</p>)}
        {badges.length > 0 && <p className="font-semibold">{badges.length === 1 ? "New badge" : `${badges.length} new badges`}</p>}
        <ul className="grid grid-cols-3 gap-2 max-h-60 overflow-auto">
          {badges.map((b, i) => (
            <li key={b.key} className="pop card !p-2" style={{ animationDelay: `${Math.min(i, 8) * 90}ms` }}><div className="text-3xl">{b.icon}</div><div className="text-sm font-semibold">{b.name}</div><div className="muted text-xs">{TIERS[b.tier - 1]}</div></li>
          ))}
        </ul>
        <button className="btn btn-primary w-full" onClick={() => dialog.current?.close()}>Continue</button>
      </div>
    </dialog>
  );
}
