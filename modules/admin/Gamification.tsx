"use client";
import Icon, { Glyph } from "@/ui/Icon";
import { useCallback, useEffect, useState } from "react";
import AdminShell from "@/shell/AdminShell";
import { supabase } from "@/lib/supabase";
import { TIERS, type Badge } from "@/lib/xp";

type Rule = { key: string; name: string; value: number };
type Mission = { key: string; period: string; name: string; target: number; xp: number; active: boolean };
type Boss = { key: string; name: string; icon: string; questions: number; pass: number; lives: number | null; seconds: number | null; xp: number; active: boolean };

function Gamification() {
  const [rules, setRules] = useState<Rule[]>([]);
  const [badges, setBadges] = useState<Badge[]>([]);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [bosses, setBosses] = useState<Boss[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const load = useCallback(async () => {
    const [r, a, m, b] = await Promise.all([supabase.from("xp_rules").select("key,name,value").order("position"), supabase.from("achievements").select("*").order("position"),
      supabase.from("quest_templates").select("*").order("period").order("position"), supabase.from("boss_templates").select("*").order("position")]);
    const failed = r.error ?? a.error ?? m.error ?? b.error;
    if (failed) return setMsg({ ok: false, text: failed.message });
    setMissions(m.data as Mission[]);
    setBosses(b.data as Boss[]);
    setRules(r.data ?? []);
    setBadges(a.data as Badge[]);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function save(table: "xp_rules" | "achievements" | "quest_templates" | "boss_templates", key: string, patch: Record<string, unknown>) {
    const { error } = await supabase.from(table).update(patch).eq("key", key);
    setMsg(error ? { ok: false, text: error.message } : { ok: true, text: "Saved." });
    load();
  }
  const number = (value: number, label: string, onSave: (n: number) => void, min = 0) => (
    <input key={value} className="input !w-24" type="number" min={min} max={100000} aria-label={label} defaultValue={value}
      onBlur={(e) => { const n = Number(e.target.value); if (e.target.value !== "" && Number.isInteger(n) && n >= min && n !== value) onSave(n); else e.target.value = String(value); }} />
  );

  return (
    <>
      <h1 className="text-2xl font-bold">XP, badges and battles</h1>
      <p className="muted">A change saves when you leave the box. XP already earned stays as it is.</p>
      {msg && <p className={msg.ok ? "success" : "error"} role="status">{msg.text}</p>}
      <section className="card space-y-2">
        <h2 className="font-semibold">XP rules and levels</h2>
        {rules.map((r) => <label key={r.key} className="flex justify-between items-center gap-3"><span>{r.name}</span>{number(r.value, r.name, (n) => save("xp_rules", r.key, { value: n }), r.key === "level_step" ? 1 : 0)}</label>)}
      </section>
      <details className="card">
        <summary className="cursor-pointer min-h-11 content-center font-semibold"><Icon name="target" /> Missions</summary>
        {missions.map((m) => (
          <div key={m.key} className="py-2 border-t" style={{ borderColor: "var(--line)" }}>
            <label className="flex items-center gap-2"><input type="checkbox" checked={m.active} onChange={(e) => save("quest_templates", m.key, { active: e.target.checked })} /><span>{m.name}<span className="muted"> · {m.period}</span></span></label>
            <div className="flex items-center gap-2"><span className="muted">Target</span>{number(m.target, `${m.name} target`, (n) => save("quest_templates", m.key, { target: n }), 1)}<span className="muted">XP</span>{number(m.xp, `${m.name} XP`, (n) => save("quest_templates", m.key, { xp: n }))}</div>
          </div>
        ))}
      </details>
      <details className="card">
        <summary className="cursor-pointer min-h-11 content-center font-semibold"><Icon name="dragon" /> Boss battles</summary>
        {bosses.map((b) => (
          <div key={b.key} className="py-2 border-t" style={{ borderColor: "var(--line)" }}>
            <label className="flex items-center gap-2"><input type="checkbox" checked={b.active} onChange={(e) => save("boss_templates", b.key, { active: e.target.checked })} /><Glyph g={b.icon} /> {b.name}</label>
            <div className="flex flex-wrap items-center gap-2">
              <span className="muted">Questions</span>{number(b.questions, `${b.name} questions`, (n) => save("boss_templates", b.key, { questions: n }), 5)}
              <span className="muted">Win %</span>{number(b.pass, `${b.name} win percent`, (n) => save("boss_templates", b.key, { pass: n }), 1)}
              <span className="muted">XP</span>{number(b.xp, `${b.name} XP`, (n) => save("boss_templates", b.key, { xp: n }))}
              {b.lives !== null && <><span className="muted">Lives</span>{number(b.lives, `${b.name} lives`, (n) => save("boss_templates", b.key, { lives: n }), 1)}</>}
              {b.seconds !== null && <><span className="muted">Seconds each</span>{number(b.seconds, `${b.name} seconds`, (n) => save("boss_templates", b.key, { seconds: n }), 5)}</>}
            </div>
          </div>
        ))}
      </details>
      {[...new Set(badges.map((b) => b.metric))].map((m) => {
        const family = badges.filter((b) => b.metric === m);
        return (
          <details key={m} className="card">
            <summary className="cursor-pointer min-h-11 content-center font-semibold"><Glyph g={family[0].icon} /> {family[0].name.replace(/ [IV]+$/, "")} <span className="muted">({family[0].unit})</span></summary>
            {family.map((b) => (
              <div key={b.key} className="flex items-center gap-2 py-1">
                <label className="flex items-center gap-2 flex-1"><input type="checkbox" checked={b.active} onChange={(e) => save("achievements", b.key, { active: e.target.checked })} />{TIERS[b.tier - 1]}</label>
                <span className="muted">at</span>{number(b.threshold, `${b.name} target`, (n) => save("achievements", b.key, { threshold: n }), 1)}
                <span className="muted">XP</span>{number(b.xp, `${b.name} XP`, (n) => save("achievements", b.key, { xp: n }))}
              </div>
            ))}
          </details>
        );
      })}
    </>
  );
}

export default function Page() {
  return <AdminShell perm="admin"><Gamification /></AdminShell>;
}
