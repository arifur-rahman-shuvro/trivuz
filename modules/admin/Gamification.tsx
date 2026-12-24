"use client";
import { useCallback, useEffect, useState } from "react";
import AdminShell from "@/shell/AdminShell";
import { supabase } from "@/lib/supabase";
import { TIERS, type Badge } from "@/lib/xp";

type Rule = { key: string; name: string; value: number };

function Gamification() {
  const [rules, setRules] = useState<Rule[]>([]);
  const [badges, setBadges] = useState<Badge[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const load = useCallback(async () => {
    const [r, a] = await Promise.all([supabase.from("xp_rules").select("key,name,value").order("position"), supabase.from("achievements").select("*").order("position")]);
    if (r.error || a.error) return setMsg({ ok: false, text: (r.error ?? a.error)!.message });
    setRules(r.data);
    setBadges(a.data as Badge[]);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function save(table: "xp_rules" | "achievements", key: string, patch: Record<string, unknown>) {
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
      <h1 className="text-2xl font-bold">XP and badges</h1>
      <p className="muted">A change saves when you leave the box. XP already earned stays as it is.</p>
      {msg && <p className={msg.ok ? "success" : "error"} role="status">{msg.text}</p>}
      <section className="card space-y-2">
        <h2 className="font-semibold">XP rules and levels</h2>
        {rules.map((r) => <label key={r.key} className="flex justify-between items-center gap-3"><span>{r.name}</span>{number(r.value, r.name, (n) => save("xp_rules", r.key, { value: n }), r.key === "level_step" ? 1 : 0)}</label>)}
      </section>
      {[...new Set(badges.map((b) => b.metric))].map((m) => {
        const family = badges.filter((b) => b.metric === m);
        return (
          <details key={m} className="card">
            <summary className="cursor-pointer min-h-11 content-center font-semibold">{family[0].icon} {family[0].name.replace(/ [IV]+$/, "")} <span className="muted">({family[0].unit})</span></summary>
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
