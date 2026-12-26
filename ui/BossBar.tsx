"use client";
import Medal from "./Medal";
import Icon, { Glyph } from "./Icon";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { rpc } from "@/lib/supabase";
import { battle, type BossResult, type BossRules } from "@/lib/quests";

type State = { rules: BossRules; result: BossResult | null } | null;

/** Boss health, lives and the result, shown above the questions of a battle. */
export default function BossBar({ id, finished, answers, total, at, finish }: { id: string; finished: boolean; answers: { right: boolean | null }[]; total: number; at: number; finish: () => void }) {
  const [state, setState] = useState<State>(null);
  const ended = useRef(false);
  useEffect(() => { rpc<State>("boss_state", { p_session: id }).then(setState, () => {}); }, [id, finished]);
  const b = state && battle(state.rules, answers);
  useEffect(() => {
    if (b?.out && !finished && !ended.current) { ended.current = true; finish(); }
  }, [b?.out, finished, finish]);
  if (!state || !b) return null;
  const { rules, result } = state;
  const stage = Math.min(3, Math.floor((at * 3) / total) + 1);

  return (
    <section className="card space-y-2" aria-label="Battle">
      <div className="flex items-center gap-3">
        <span className={`text-4xl ${result?.won ? "opacity-40" : ""}`} aria-hidden="true"><Glyph g={rules.icon} size={38} /></span>
        <div className="flex-1 min-w-0">
          <b className="block truncate">{rules.name}{rules.scope_name && ` · ${rules.scope_name}`}</b>
          <span className="muted"><span className="capitalize">{rules.tier}</span> · stage {stage} of 3</span>
        </div>
        {b.lives !== null && <span aria-label={`${b.lives} lives left`}>{b.lives ? Array.from({ length: b.lives }, (_, i) => <Icon key={i} name="heart" className="text-[var(--bad)] fill-current" />) : <Icon name="heartOff" />}</span>}
      </div>
      <div className="flex justify-between muted"><span>Boss HP</span><span>{b.hp}%</span></div>
      <div className="bar bar-hp" role="progressbar" aria-label="Boss health" aria-valuemin={0} aria-valuemax={100} aria-valuenow={b.hp}><i style={{ width: `${b.hp}%` }} /></div>
      <div className="flex justify-between muted"><span>Your hits</span><span>{b.right} of {rules.need} needed</span></div>
      <div className="bar" role="progressbar" aria-label="Your progress" aria-valuemin={0} aria-valuemax={rules.need} aria-valuenow={Math.min(b.right, rules.need)}><i style={{ width: `${Math.min(100, (100 * b.right) / rules.need)}%` }} /></div>
      {!finished && b.won && <button className="btn btn-primary w-full pop" onClick={finish}>Boss defeated! Claim the win</button>}
      {finished && result && (
        <div className="pop text-center space-y-1">
          <p className="text-2xl font-bold">{result.won ? <>Victory {result.medal && <Medal kind={result.medal} />}</> : "The boss survived"}</p>
          <p className="muted">{result.correct} of {result.answered} hits landed{result.xp > 0 ? ` · +${result.xp} XP` : result.won ? " · XP for this boss already earned this week" : ` · ${result.need} needed`}</p>
          <Link href="/quests?tab=bosses" className="btn w-full">Back to battles</Link>
        </div>
      )}
    </section>
  );
}
