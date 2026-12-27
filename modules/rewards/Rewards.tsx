"use client";
import Icon, { Glyph } from "@/ui/Icon";
import Skeleton from "@/ui/Skeleton";
import { useEffect, useState } from "react";
import Shell, { useMe } from "@/shell/Shell";
import Avatar from "@/ui/Avatar";
import Art from "@/ui/Art";
import Tabs from "@/ui/Tabs";
import Celebrate from "@/ui/Celebrate";
import { LevelBar } from "@/ui/LevelCard";
import { loadTree, chapterLabel, type Subject } from "@/lib/curriculum";
import { AVATARS, mySubjects } from "@/lib/profile";
import { stat, type Count } from "@/lib/stats";
import { rpc, supabase } from "@/lib/supabase";
import { useCosmetics } from "@/lib/useCosmetics";
import { KINDS, MASTERY, TIERS, mastery, type Badge, type Cosmetic, type Progression } from "@/lib/xp";

const TABS = ["Badges", "Skills", "Style", "XP"] as const;

const SHOW = ["All", "Unlocked", "In progress", "Locked"] as const;
const METAL = ["#b0703c", "#8d99ae", "#d99a06", "#3fa7c4", "#7c6cf0"];

function Badges({ p }: { p: Progression }) {
  const [show, setShow] = useState<(typeof SHOW)[number]>("All");
  const [all, setAll] = useState<Badge[]>([]);
  useEffect(() => { supabase.from("achievements").select("*").order("position").then(({ data }) => setAll((data ?? []) as Badge[])); }, []);
  const won = new Set(p.badges.map((b) => b.key));
  const families = [...new Set(all.map((b) => b.metric))].map((m) => all.filter((b) => b.metric === m && (b.active || won.has(b.key)))).filter((f) => f.length);
  const at = new Map(p.badges.map((b) => [b.key, b.at]));
  const state = (f: Badge[]) => f.some((b) => won.has(b.key)) ? "Unlocked" : (p.metrics[f[0].metric] ?? 0) > 0 ? "In progress" : "Locked";
  // A family with a badge can still be in progress towards the next one.
  const shown = families.filter((f) => show === "All" || (show === "In progress" ? (p.metrics[f[0].metric] ?? 0) > 0 && f.some((b) => !won.has(b.key)) : state(f) === show));
  const trophies = all.filter((b) => b.tier === 5 && won.has(b.key));
  return (
    <>
      <p className="muted">{won.size} of {all.filter((b) => b.active).length} unlocked</p>
      {trophies.length > 0 && <section className="card"><h2 className="font-semibold"><Icon name="trophy" /> Trophies</h2><p>{trophies.map((b) => b.name).join(" · ")}</p></section>}
      <Tabs tabs={SHOW} value={show} onChange={setShow} label="Which badges" />
      {all.length > 0 && !shown.length && <section className="card"><Art kind="list" /><p className="muted text-center empty">No badges here yet.</p></section>}
      {shown.map((family) => {
        const have = p.metrics[family[0].metric] ?? 0;
        const next = family.find((b) => !won.has(b.key));
        const last = family.filter((b) => won.has(b.key)).at(-1);
        return (
          <section key={family[0].metric} className="card">
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className={last ? "burst-still" : ""} style={{ color: last ? METAL[last.tier - 1] : "var(--muted)" }}><Glyph g={family[0].icon} size={30} /></span>
              <div className="flex-1">
                <h2 className="font-semibold">{family[0].name.replace(/ [IV]+$/, "")}</h2>
                <p className="muted">{next ? `${Math.min(have, next.threshold)} / ${next.threshold} ${next.unit} · +${next.xp} XP` : `All done: ${have} ${family[0].unit}`}</p>
              </div>
            </div>
            {next && <div className="bar my-2"><i style={{ width: `${Math.min(100, (100 * have) / next.threshold)}%` }} /></div>}
            {last && <p className="muted text-xs mb-1">{TIERS[last.tier - 1]} unlocked on {new Date(at.get(last.key)!).toLocaleDateString()}</p>}
            <div className="flex gap-1">
              {family.map((b) => <span key={b.key} className={`flex-1 text-center text-xs rounded-md py-1 border ${won.has(b.key) ? "chip-on font-semibold" : "muted opacity-60"}`} style={{ borderColor: "var(--line)" }} title={`${b.name}: ${b.threshold} ${b.unit}`}>{won.has(b.key) && <Icon name="check" size={11} />} {TIERS[b.tier - 1]}</span>)}
            </div>
          </section>
        );
      })}
    </>
  );
}

function Skills() {
  const me = useMe();
  const [tree, setTree] = useState<Subject[]>([]);
  const [counts, setCounts] = useState<Count[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    Promise.all([loadTree(), rpc<Count[]>("qbank_counts")]).then(([t, c]) => { setTree(t); setCounts(c); }, (e) => setError(e.message));
  }, []);
  if (error) return <p className="error">{error}</p>;
  if (!counts) return <Skeleton />;
  const level = (ids: string[]) => { const s = stat(counts, ids); return { ...s, step: mastery(s.total, s.attempted, s.attempted - s.incorrect) }; };
  const subjects = mySubjects(tree, me);
  return (
    <>
      <p className="muted">Each topic fills up as more of its questions are answered correctly.</p>
      {!subjects.length && <p className="card empty">No subjects yet.</p>}
      {subjects.map((s) => (
        <details key={s.id} className="card" open={subjects.length === 1}>
          <summary className="cursor-pointer min-h-11 content-center font-semibold">{s.level} · {s.name}</summary>
          {s.chapters.map((c) => {
            const topics = c.topics.map((t) => ({ t, ...level([t.id]) })).filter((x) => x.total);
            if (!topics.length) return null;
            const done = topics.every((x) => x.step === 4);
            return (
              <div key={c.id} className="skill-chapter">
                <h3 className="font-semibold">{done && <><Icon name="medal" label="Mastered" /> </>}{chapterLabel(c)}</h3>
                {topics.map((x) => (
                  <div key={x.t.id} className="skill-node" data-step={x.step}>
                    <div className="flex justify-between gap-2"><span>{x.t.name}</span><span className="muted">{MASTERY[x.step]}</span></div>
                    <div className="flex gap-1" aria-label={`${x.step} of 4`}>{[1, 2, 3, 4].map((n) => <span key={n} className="h-1.5 flex-1 rounded" style={{ background: n <= x.step ? "var(--accent)" : "var(--soft)" }} />)}</div>
                  </div>
                ))}
              </div>
            );
          })}
        </details>
      ))}
    </>
  );
}

type Worn = { avatar: string | null; title: string | null; frame: string | null; accessory: string | null };

function Style({ p, worn, wear }: { p: Progression; worn: Worn; wear: (patch: Partial<Worn>) => void }) {
  const all = useCosmetics();
  const group = (kind: Cosmetic["kind"], label: string) => (
    <section className="card">
      <h2 className="font-semibold mb-2">{label}</h2>
      <div className="grid grid-cols-3 gap-2">
        {all.filter((c) => c.kind === kind).map((c) => {
          const open = p.level >= c.min_level && p.badges.length >= c.min_badges;
          const on = worn[kind] === c.key;
          return (
            <button key={c.key} className={`btn !px-1 flex flex-col items-center ${on ? "chip-on" : ""}`} disabled={!open} aria-pressed={on} onClick={() => wear({ [kind]: on ? null : c.key })}>
              {kind === "frame" && <span className="h-6 w-6 rounded-full" style={{ boxShadow: `inset 0 0 0 4px ${c.value}` }} />}
              {kind === "accessory" && <Glyph g={c.value} size={26} />}
              <span className="text-sm">{c.label}</span>
              {!open && <span className="muted text-xs"><Icon name="lock" size={12} /> {c.min_badges ? `${c.min_badges} badges` : `Level ${c.min_level}`}</span>}
            </button>
          );
        })}
      </div>
    </section>
  );
  return (
    <>
      <section className="card">
        <h2 className="font-semibold mb-2">Picture</h2>
        <div className="flex flex-wrap gap-2">{AVATARS.map((a) => <button key={a} className={`btn !px-0 w-11 text-xl ${worn.avatar === a ? "chip-on" : ""}`} aria-pressed={worn.avatar === a} aria-label={`Picture ${AVATARS.indexOf(a) + 1}`} onClick={() => wear({ avatar: worn.avatar === a ? null : a })}><Glyph g={a} size={26} /></button>)}</div>
      </section>
      {group("title", "Title")}
      {group("frame", "Frame")}
      {group("accessory", "Accessory")}
    </>
  );
}

function Rewards() {
  const me = useMe();
  const titles = useCosmetics();
  const [p, setP] = useState<Progression | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Badges");
  const [worn, setWorn] = useState<Worn>({ avatar: me.avatar, title: me.title, frame: me.frame, accessory: me.accessory });
  const [error, setError] = useState("");
  useEffect(() => { const t = new URLSearchParams(location.search).get("tab"); if (TABS.includes(t as (typeof TABS)[number])) setTab(t as (typeof TABS)[number]); }, []);
  useEffect(() => { rpc<Progression>("my_progression").then(setP, (e) => setError(e.message)); }, []);
  if (!p) return error ? <p className="error">{error}</p> : <Skeleton />;

  async function wear(patch: Partial<Worn>) {
    const { error } = await supabase.from("profiles").update(patch).eq("id", me.id);
    setError(error?.message ?? "");
    if (!error) setWorn((w) => ({ ...w, ...patch }));
  }
  const title = titles.find((c) => c.key === worn.title)?.value;

  return (
    <>
      <h1 className="text-2xl font-bold">Rewards</h1>
      <section className="card space-y-2">
        <div className="flex items-center gap-4">
          <Avatar me={{ display_name: me.display_name, photo_path: me.photo_path, ...worn }} large />
          <div><b>{me.display_name}</b>{title && <div className="muted">{title}</div>}<div className="muted">{p.xp} XP in total</div></div>
        </div>
        <LevelBar p={p} />
        <div className="grid grid-cols-3 text-center">
          <div><b><Icon name="flame" /> {p.streak}</b><div className="muted">day streak</div></div>
          <div><b><Icon name="calendar" /> {p.week_streak}</b><div className="muted">week streak</div></div>
          <div><b>×{p.multiplier / 100}</b><div className="muted">XP bonus</div></div>
        </div>
        {p.multiplier === 100 && <p className="muted">Study 7 days in a row to earn ×1.2 XP, 30 days for ×1.5.</p>}
      </section>
      <Tabs tabs={TABS} value={tab} onChange={setTab} label="Rewards sections" />
      {error && <p className="error" role="alert">{error}</p>}
      {tab === "Badges" && <Badges p={p} />}
      {tab === "Skills" && <Skills />}
      {tab === "Style" && <Style p={p} worn={worn} wear={wear} />}
      {tab === "XP" && (
        <>
          <section className="card">
            <h2 className="font-semibold">By subject</h2>
            {!p.subjects.length && <p className="muted">Answer questions correctly to earn XP.</p>}
            {p.subjects.map((s) => <p key={s.name} className="flex justify-between"><span>{s.name}</span><b>{s.xp} XP</b></p>)}
          </section>
          <section className="card">
            <h2 className="font-semibold">Recent</h2>
            {p.history.map((h, i) => <p key={i} className="flex justify-between gap-2"><span>{KINDS[h.kind] ?? h.kind}<span className="muted block text-xs">{new Date(h.at).toLocaleString()}</span></span><b>+{h.amount}</b></p>)}
          </section>
          <section className="card muted">
            <p>XP comes from correct answers (harder ones give more), reviewing after 3 days, finishing tests, daily targets and streaks. Repeating the same question, or answering without reading, earns nothing. XP cannot be bought.</p>
          </section>
        </>
      )}
      <Celebrate data={p} />
    </>
  );
}

export default function Page() {
  return <Shell><Rewards /></Shell>;
}
