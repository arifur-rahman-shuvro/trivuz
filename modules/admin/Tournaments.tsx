"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import AdminShell from "@/shell/AdminShell";
import { rpc } from "@/lib/supabase";
import { chapterLabel, loadTree, type Subject } from "@/lib/curriculum";
import { CADENCES, CATEGORIES, FORMATS, phase, type Tournament, type View } from "@/lib/tournament";

type Dispute = { id: number; tournament_id: string; title: string; name: string; note: string; at: string };
const empty = { title: "", category: "public", cadence: "once", format: "single", level: "SSC", questions: "10", duration_min: "10", negative: "0", rounds: "3", round_minutes: "1440", max_players: "256", reward_xp: "200", starts_at: "", notes: "" };

function AdminTournaments() {
  const [tree, setTree] = useState<Subject[]>([]);
  const [items, setItems] = useState<Tournament[]>([]);
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [f, setF] = useState(empty);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [repeat, setRepeat] = useState(false);
  const [players, setPlayers] = useState<View | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => rpc<{ items: Tournament[]; disputes: Dispute[] }>("admin_tournaments")
    .then((d) => { setItems(d.items); setDisputes(d.disputes); }, (e) => setMsg({ ok: false, text: e.message })), []);
  useEffect(() => { loadTree().then(setTree, (e) => setMsg({ ok: false, text: e.message })); load(); }, [load]);

  async function run(fn: () => Promise<unknown>, done: string) {
    setBusy(true);
    setMsg(null);
    try { await fn(); setMsg({ ok: true, text: done }); await load(); } catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
    setBusy(false);
  }
  const act = (id: string, action: string, done: string, extra: Record<string, unknown> = {}) =>
    run(() => rpc("admin_tournament", { p_id: id, p_action: action, ...extra }), done);

  const field = (key: keyof typeof empty, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block">{label}<input className="input" value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} {...props} /></label>
  );
  const choose = (key: "category" | "cadence" | "format", label: string, options: Record<string, string>) => (
    <label className="block">{label}<select className="input" value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })}>{Object.entries(options).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
  );
  const shown = tree.filter((s) => !f.level || s.level === f.level);
  function toggle(ids: string[]) {
    const next = new Set(picked);
    const all = ids.every((id) => next.has(id));
    ids.forEach((id) => (all ? next.delete(id) : next.add(id)));
    setPicked(next);
  }

  function create(e: React.FormEvent, publish: boolean) {
    e.preventDefault();
    const starts = new Date(f.starts_at).toISOString();
    run(async () => {
      await rpc("admin_save_tournament", { p: { ...f, rounds: f.format === "single" ? 1 : f.rounds, starts_at: starts, reg_closes_at: starts, repeat, topics: [...picked] }, p_publish: publish });
      setF({ ...empty, level: f.level });
      setPicked(new Set());
    }, publish ? "Published. Students can register now." : "Saved as a draft.");
  }

  return (
    <>
      <h1 className="text-2xl font-bold">Tournaments</h1>
      {msg && <p className={msg.ok ? "success" : "error"} role="status">{msg.text}</p>}

      {disputes.length > 0 && (
        <section className="card space-y-2">
          <h2 className="font-semibold">Open reports</h2>
          {disputes.map((d) => (
            <div key={d.id}>
              <p><b>{d.name}</b> · {d.title}</p>
              <p>“{d.note}”</p>
              <div className="flex gap-2">
                {(["resolved", "dismissed"] as const).map((status) => (
                  <button key={status} className="btn capitalize" disabled={busy} onClick={() => {
                    const reply = prompt("Reply to the student (optional)");
                    if (reply !== null) run(() => rpc("admin_close_dispute", { p_id: d.id, p_status: status, p_reply: reply }), "Report closed.");
                  }}>{status}</button>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      <details className="card">
        <summary className="cursor-pointer min-h-11 content-center font-semibold">New tournament</summary>
        <form className="space-y-2" onSubmit={(e) => create(e, true)}>
          {field("title", "Title", { required: true, maxLength: 120 })}
          <div className="grid grid-cols-2 gap-2">
            {choose("category", "Type", CATEGORIES)}
            {choose("format", "Format", FORMATS)}
            {choose("cadence", "How often", CADENCES)}
            <label className="block">Class<select className="input" value={f.level} onChange={(e) => { setF({ ...f, level: e.target.value }); setPicked(new Set()); }}><option>SSC</option><option>HSC</option><option value="">SSC and HSC</option></select></label>
            {field("questions", "Questions per round", { type: "number", min: 5, max: 100, required: true })}
            {field("duration_min", "Minutes per paper", { type: "number", min: 1, max: 180, required: true })}
            {f.format !== "single" && field("rounds", "Rounds (at most)", { type: "number", min: 1, max: 9, required: true })}
            <label className="block">Each round stays open<select className="input" value={f.round_minutes} onChange={(e) => setF({ ...f, round_minutes: e.target.value })}>
              {[[15, "15 minutes"], [30, "30 minutes"], [60, "1 hour"], [180, "3 hours"], [1440, "1 day"], [4320, "3 days"], [10080, "7 days"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select></label>
            {field("negative", "Lost per wrong", { type: "number", min: 0, max: 1, step: 0.05, required: true })}
            {field("max_players", "Most players", { type: "number", min: 2, max: 512, required: true })}
            {field("reward_xp", "XP for 1st place", { type: "number", min: 0, max: 1000, required: true })}
          </div>
          {field("starts_at", "Starts (registration closes then)", { type: "datetime-local", required: true })}
          {f.cadence !== "once" && <label className="flex items-center gap-2 min-h-11"><input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} />Create the next one automatically</label>}
          <fieldset className="border rounded-lg p-2" style={{ borderColor: "var(--line)" }}>
            <legend className="font-semibold">Topics</legend>
            {shown.map((s) => s.chapters.map((c) => (
              <details key={c.id}>
                <summary className="cursor-pointer min-h-11 content-center">{s.level} {s.name} · {chapterLabel(c)} <span className="muted">{c.topics.filter((t) => picked.has(t.id)).length || ""}</span></summary>
                <label className="flex items-center gap-2 min-h-11 pl-4"><input type="checkbox" disabled={!c.topics.length} checked={c.topics.length > 0 && c.topics.every((t) => picked.has(t.id))} onChange={() => toggle(c.topics.map((t) => t.id))} /><b>Whole chapter</b></label>
                {c.topics.map((t) => <label key={t.id} className="flex items-center gap-2 min-h-11 pl-4"><input type="checkbox" checked={picked.has(t.id)} onChange={() => toggle([t.id])} />{t.name}</label>)}
              </details>
            )))}
            <button type="button" className="btn w-full" onClick={() => toggle(shown.flatMap((s) => s.chapters.flatMap((c) => c.topics.map((t) => t.id))))}>Select all topics</button>
          </fieldset>
          <label className="block">Extra notes for players<textarea className="input" rows={2} maxLength={2000} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></label>
          <div className="flex gap-2">
            <button className="btn btn-primary flex-1" disabled={busy || !picked.size}>Publish</button>
            <button type="button" className="btn flex-1" disabled={busy || !picked.size || !f.starts_at || !f.title} onClick={(e) => create(e, false)}>Save draft</button>
          </div>
        </form>
      </details>

      {items.map((t) => (
        <article key={t.id} className="card space-y-2">
          <Link href={`/tournaments/view?id=${t.id}`} className="block"><b>{t.title}</b><span className="muted block">{FORMATS[t.format]} · {phase(t)} · {t.players} players · starts {new Date(t.starts_at).toLocaleString()}</span></Link>
          <div className="flex gap-2 flex-wrap">
            {t.status === "draft" && <button className="btn" disabled={busy} onClick={() => act(t.id, "publish", "Published.")}>Publish</button>}
            {t.status === "completed" && <button className="btn btn-primary" disabled={busy} onClick={() => confirm("Verify results and give rewards? Check reports first.") && act(t.id, "verify", "Results verified.")}>Verify results</button>}
            {["published", "running", "completed"].includes(t.status) && t.players > 0 && <button className="btn" onClick={() => rpc<View>("tournament_view", { p_id: t.id }).then(setPlayers, (e) => setMsg({ ok: false, text: e.message }))}>Players</button>}
            {["draft", "published", "running"].includes(t.status) && <button className="btn" disabled={busy} onClick={() => {
              const reason = prompt("Why is it cancelled? Players see this.");
              if (reason !== null) act(t.id, "cancel", "Cancelled.", { p_text: reason });
            }}>Cancel</button>}
            {t.repeat && t.status !== "cancelled" && <button className="btn" disabled={busy} onClick={() => act(t.id, "stop_repeat", "It will not repeat.")}>Stop repeating</button>}
            {["verified", "cancelled"].includes(t.status) && <button className="btn" disabled={busy} onClick={() => act(t.id, "archive", "Archived.")}>Archive</button>}
          </div>
          {players?.id === t.id && players.standings.map((p, i) => (
            <div key={i} className="flex items-center justify-between gap-2">
              <span>{p.name}{p.disqualified && <span className="muted"> · disqualified</span>}</span>
              {!p.disqualified && <button className="btn" disabled={busy} onClick={async () => {
                const reason = prompt(`Disqualify ${p.name}? Give the reason.`);
                if (!reason) return;
                await act(t.id, "disqualify", "Disqualified.", { p_user: p.user_id, p_text: reason });
                setPlayers(null);
              }}>Disqualify</button>}
            </div>
          ))}
        </article>
      ))}
    </>
  );
}

export default function Page() {
  return <AdminShell perm="tournaments"><AdminTournaments /></AdminShell>;
}
