"use client";
import type { MedalKind } from "@/lib/quests";
import Medal from "@/ui/Medal";
import Icon, { Glyph } from "@/ui/Icon";
import Skeleton from "@/ui/Skeleton";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Shell, { useMe } from "@/shell/Shell";
import Celebrate from "@/ui/Celebrate";
import { chapterLabel, loadTree, type Subject } from "@/lib/curriculum";
import { mySubjects } from "@/lib/profile";
import { rpc, supabase } from "@/lib/supabase";
import { PERIODS, daysLeft, type BossResult, type Quests as Data } from "@/lib/quests";
import type { Progression } from "@/lib/xp";

type Boss = { key: string; name: string; icon: string; about: string; scope: "chapter" | "subject" | "mine"; questions: number; pass: number; lives: number | null; seconds: number | null; xp: number };
type Bosses = { results: BossResult[]; medals: Record<string, MedalKind> };
const TABS = ["missions", "bosses", "history"] as const;

function Missions({ data }: { data: Data }) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date());
  return (Object.keys(PERIODS) as (keyof typeof PERIODS)[]).map((period) => {
    const list = data.active.filter((m) => m.period === period);
    if (!list.length) return null;
    const left = daysLeft(list[0].ends, today);
    return (
      <section key={period} className="card">
        <div className="flex justify-between gap-2"><h2 className="font-semibold">{PERIODS[period]}</h2><span className="muted">{left === 1 ? "ends tonight" : `${left} days left`}</span></div>
        {list.map((m) => (
          <div key={m.key} className="border-t py-2" style={{ borderColor: "var(--line)" }}>
            <div className="flex justify-between gap-2"><span className="font-medium">{m.done && <><Icon name="check" className="text-[var(--ok)]" label="Done" /> </>}{m.name}{m.scope_name && `: ${m.scope_name}`}</span><b className="whitespace-nowrap">+{m.xp} XP</b></div>
            <div className="bar my-1"><i style={{ width: `${(100 * m.progress) / m.target}%` }} /></div>
            <div className="muted flex justify-between"><span className="capitalize">{m.tier}</span><span>{m.progress} / {m.target}</span></div>
          </div>
        ))}
      </section>
    );
  });
}

function Battles({ data }: { data: Bosses }) {
  const me = useMe();
  const router = useRouter();
  const [bosses, setBosses] = useState<Boss[]>([]);
  const [tree, setTree] = useState<Subject[]>([]);
  const [tier, setTier] = useState("normal");
  const [scope, setScope] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    supabase.from("boss_templates").select("*").eq("active", true).order("position").then(({ data }) => setBosses((data ?? []) as Boss[]));
    loadTree().then(setTree, (e) => setError(e.message));
  }, []);
  const subjects = mySubjects(tree, me);

  async function start(b: Boss) {
    setBusy(true);
    setError("");
    try {
      const id = await rpc<string>("start_boss", { p_key: b.key, p_scope: b.scope === "mine" ? null : scope[b.key], p_tier: tier });
      router.push(`/session?id=${id}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  const pass = (b: Boss) => Math.min(100, b.pass + (tier === "normal" ? 0 : tier === "hard" ? 10 : 20));

  return (
    <>
      <div className="flex gap-2" role="group" aria-label="Difficulty">
        {["normal", "hard", "legend"].map((t) => <button key={t} className={`btn flex-1 capitalize ${tier === t ? "chip-on" : ""}`} aria-pressed={tier === t} onClick={() => setTier(t)}>{t}</button>)}
      </div>
      <p className="muted">Harder battles need more right answers, give fewer lives and less time, and pay more XP. Each boss pays XP once a week.</p>
      {error && <p className="error" role="alert">{error}</p>}
      {bosses.map((b) => (
        <article key={b.key} className="card space-y-2">
          <div className="flex gap-3 items-center">
            <span className="text-3xl" aria-hidden="true"><Glyph g={b.icon} size={30} /></span>
            <div className="flex-1">
              <h2 className="font-semibold">{b.name} {data.medals[b.key] && <Medal kind={data.medals[b.key]} />}</h2>
              <p className="muted">{b.about}</p>
            </div>
          </div>
          <p className="muted">Up to {b.questions} questions · {pass(b)}% to win{b.lives ? ` · ${Math.max(1, b.lives - (tier === "normal" ? 0 : tier === "hard" ? 1 : 2))} lives` : ""}{b.seconds ? " · timed" : ""} · {Math.floor((b.xp * (tier === "normal" ? 2 : tier === "hard" ? 3 : 4)) / 2)} XP</p>
          {b.scope !== "mine" && (
            <select className="input" aria-label={`${b.name}: what to battle`} value={scope[b.key] ?? ""} onChange={(e) => setScope({ ...scope, [b.key]: e.target.value })}>
              <option value="">Choose a {b.scope}…</option>
              {b.scope === "subject"
                ? subjects.map((s) => <option key={s.id} value={s.id}>{s.level} · {s.name}</option>)
                : subjects.map((s) => <optgroup key={s.id} label={`${s.level} · ${s.name}`}>{s.chapters.map((c) => <option key={c.id} value={c.id}>{chapterLabel(c)}</option>)}</optgroup>)}
            </select>
          )}
          <button className="btn btn-primary w-full" disabled={busy || (b.scope !== "mine" && !scope[b.key])} onClick={() => start(b)}>Fight</button>
        </article>
      ))}
    </>
  );
}

function History({ quests, bosses }: { quests: Data; bosses: Bosses }) {
  return (
    <>
      <section className="card">
        <h2 className="font-semibold">Battles</h2>
        {!bosses.results.length && <p className="muted empty">No battles yet.</p>}
        {bosses.results.map((r) => (
          <a key={r.session_id} href={`/session?id=${r.session_id}`} className="flex justify-between gap-2 py-2 border-t" style={{ borderColor: "var(--line)" }}>
            <span>{r.won ? (r.medal ? <Medal kind={r.medal} /> : <Icon name="check" label="Won" />) : <Icon name="cross" label="Lost" />} <span className="capitalize">{r.key}</span>{r.scope_name && ` · ${r.scope_name}`}<span className="muted block text-xs capitalize">{r.tier} · {new Date(r.finished_at).toLocaleString()}</span></span>
            <span className="muted whitespace-nowrap">{r.correct}/{r.answered}</span>
          </a>
        ))}
      </section>
      <section className="card">
        <h2 className="font-semibold">Missions completed</h2>
        {!quests.history.length && <p className="muted">None yet.</p>}
        {quests.history.map((h, i) => (
          <p key={i} className="flex justify-between gap-2 py-1"><span>{h.name}{h.scope_name && `: ${h.scope_name}`}<span className="muted block text-xs">{new Date(h.at).toLocaleDateString()}</span></span><b>+{h.xp}</b></p>
        ))}
      </section>
    </>
  );
}

function Quests() {
  const wanted = useSearchParams().get("tab");
  const [tab, setTab] = useState<(typeof TABS)[number]>(TABS.find((t) => t === wanted) ?? "missions");
  const [quests, setQuests] = useState<Data | null>(null);
  const [bosses, setBosses] = useState<Bosses | null>(null);
  const [progress, setProgress] = useState<Progression | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    (async () => {
      try {
        const q = await rpc<Data>("my_quests");
        setQuests(q);
        setBosses(await rpc<Bosses>("my_bosses"));
        const p = await rpc<Progression>("my_progression");
        setProgress({ ...p, leveled_up: p.leveled_up || p.level > q.level_before });
      } catch (e) {
        setError((e as Error).message);
      }
    })();
  }, []);

  return (
    <>
      <h1 className="text-2xl font-bold">Quests</h1>
      <div className="flex gap-2" role="tablist">
        {TABS.map((t) => <button key={t} role="tab" aria-selected={tab === t} className={`btn flex-1 capitalize ${tab === t ? "chip-on" : ""}`} onClick={() => setTab(t)}>{t}</button>)}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {!error && (!quests || !bosses) && <Skeleton />}
      {quests && tab === "missions" && <Missions data={quests} />}
      {bosses && tab === "bosses" && <Battles data={bosses} />}
      {quests && bosses && tab === "history" && <History quests={quests} bosses={bosses} />}
      {progress && <Celebrate data={progress} missions={quests?.new} />}
    </>
  );
}

export default function Page() {
  return <Shell><Suspense><Quests /></Suspense></Shell>;
}
