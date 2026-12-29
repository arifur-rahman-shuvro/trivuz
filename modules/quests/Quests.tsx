"use client";
import type { MedalKind } from "@/lib/quests";
import Medal from "@/ui/Medal";
import Icon, { Glyph } from "@/ui/Icon";
import Skeleton from "@/ui/Skeleton";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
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

const ICONS: Record<string, string> = {
  target: "M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M12 12l8-8M16 4h4v4", crown: "M3 8l4 4 5-7 5 7 4-4-2 11H5z", history: "M3 12a9 9 0 1 0 3-6.700M3 4v4h4M12 7v5l3 2",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 2", calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4", bolt: "M13 2 4 14h7l-1 8 9-12h-7z",
  heart: "M12 20s-8-5-8-11a4 4 0 0 1 8-2 4 4 0 0 1 8 2c0 6-8 11-8 11z", question: "M9 9a3 3 0 1 1 4 3c-1 .600-1 1-1 2M12 18h.010", chevron: "M9 6l6 6-6 6",
};
const Line = ({ name, size = 18 }: { name: string; size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[name]} /></svg>;
const Art = ({ src }: { src: string }) => <img src={src} alt="" width="56" height="56" />;

/** A picture and a place to go for each kind of mission. */
const MISSION: Record<string, [string, string]> = {
  answered: ["/compete/flame.webp", "/practice"], correct: ["", "/practice"], accuracy: ["/home/target.webp", "/practice"], speed: ["/quests/stopwatch.webp", "/practice"],
  review: ["/revise/history.webp", "/revise"], subject: ["/progress/books-stack.webp", "/practice"], chapter: ["/practice/book.webp", "/practice"], topic: ["/home/open-book.webp", "/practice"],
  boss: ["/practice/i-crown.webp", "/quests?tab=bosses"], badges: ["/quests/shield.webp", "/rewards"], days: ["/revise/date.webp", "/practice"],
};

function Missions({ data, toBosses }: { data: Data; toBosses: () => void }) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date());
  if (!data.active.length) return <p className="tp-card">No missions right now.</p>;
  return (Object.keys(PERIODS) as (keyof typeof PERIODS)[]).map((period) => {
    const list = data.active.filter((m) => m.period === period);
    if (!list.length) return null;
    const left = daysLeft(list[0].ends, today);
    return (
      <section key={period} className="tp-card q-period">
        <div className="q-head"><h2><Line name="calendar" size={20} />{PERIODS[period]}</h2><span><Line name="clock" size={15} />{left === 1 ? "ends tonight" : `${left} days left`}</span></div>
        {list.map((m) => {
          const [art, href] = MISSION[m.kind] ?? ["", "/practice"];
          return (
            <Link key={m.key} href={href} className="q-mission" onClick={m.kind === "boss" ? toBosses : undefined}>
              <span className="q-tile">{art ? <Art src={art} /> : <span className="q-tick"><Icon name="check" size={26} /></span>}</span>
              <span className="q-body">
                <span className="q-line"><span className="q-name">{m.done && <><Icon name="check" className="text-[var(--ok)]" label="Done" /> </>}{m.name}{m.scope_name && `: ${m.scope_name}`}</span><b className="q-xp">+{m.xp} XP</b></span>
                <span className="bar block"><i style={{ width: `${Math.min(100, (100 * m.progress) / m.target)}%`, display: "block" }} /></span>
                <span className="q-line q-foot"><span className="q-tier">{m.tier}</span><span>{m.progress} / {m.target}</span></span>
              </span>
            </Link>
          );
        })}
      </section>
    );
  });
}

const BOSS_ART: Record<string, string> = {
  chapter: "/quests/dragon.webp", subject: "/progress/books-stack.webp", weekly: "/revise/date.webp", grand: "/practice/i-crown.webp",
  survival: "/quests/heart.webp", time: "/quests/stopwatch.webp", accuracy: "/practice/i-target.webp", mixed: "/compete/swords.webp",
};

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
      <div className="q-tiers" role="group" aria-label="Difficulty">
        {["normal", "hard", "legend"].map((t) => <button key={t} className="q-tab capitalize" aria-pressed={tier === t} onClick={() => setTier(t)}>{t}</button>)}
      </div>
      <p className="q-hint">Harder battles need more right answers, give fewer lives and less time, and pay more XP. Each boss pays XP once a week.</p>
      {error && <p className="error" role="alert">{error}</p>}
      {bosses.map((b) => (
        <article key={b.key} className="tp-card q-boss">
          {BOSS_ART[b.key] && <img className="q-mark" src={BOSS_ART[b.key]} alt="" width="64" height="64" />}
          <div className="q-bosshead">
            <span className="q-tile" aria-hidden="true">{BOSS_ART[b.key] ? <Art src={BOSS_ART[b.key]} /> : <Glyph g={b.icon} size={30} />}</span>
            <div className="min-w-0">
              <h2>{b.name} {data.medals[b.key] && <Medal kind={data.medals[b.key]} />}</h2>
              <p>{b.about}</p>
            </div>
          </div>
          <ul className="q-chips">
            <li><Line name="question" size={14} />Up to {b.questions} questions</li>
            <li><Line name="target" size={14} />{pass(b)}% to win</li>
            {b.lives ? <li><Line name="heart" size={14} />{Math.max(1, b.lives - (tier === "normal" ? 0 : tier === "hard" ? 1 : 2))} {b.lives - (tier === "normal" ? 0 : tier === "hard" ? 1 : 2) > 1 ? "lives" : "life"}</li> : null}
            {b.seconds ? <li><Line name="clock" size={14} />timed</li> : null}
            <li><Line name="bolt" size={14} />{Math.floor((b.xp * (tier === "normal" ? 2 : tier === "hard" ? 3 : 4)) / 2)} XP</li>
          </ul>
          {b.scope !== "mine" && (
            <select className="input" aria-label={`${b.name}: what to battle`} value={scope[b.key] ?? ""} onChange={(e) => setScope({ ...scope, [b.key]: e.target.value })}>
              <option value="">Choose a {b.scope}…</option>
              {b.scope === "subject"
                ? subjects.map((s) => <option key={s.id} value={s.id}>{s.level} · {s.name}</option>)
                : subjects.map((s) => <optgroup key={s.id} label={`${s.level} · ${s.name}`}>{s.chapters.map((c) => <option key={c.id} value={c.id}>{chapterLabel(c)}</option>)}</optgroup>)}
            </select>
          )}
          <button className="tp-cta" disabled={busy || (b.scope !== "mine" && !scope[b.key])} onClick={() => start(b)}><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4v16l13-8z" /></svg>Fight</button>
        </article>
      ))}
    </>
  );
}

/** History rows carry only the mission's name, so the picture follows the words in it. */
const pictureFor = (name: string) =>
  (([[/accuracy/i, "/home/target.webp"], [/badge/i, "/quests/shield.webp"], [/topic|warm/i, "/quests/flame.webp"], [/boss/i, "/practice/i-crown.webp"], [/revis/i, "/revise/history.webp"],
    [/day|regular/i, "/revise/date.webp"], [/quick/i, "/quests/stopwatch.webp"], [/chapter|subject/i, "/progress/books-stack.webp"]] as [RegExp, string][]).find(([re]) => re.test(name))?.[1]) ?? "/practice/i-star.webp";

function History({ quests, bosses }: { quests: Data; bosses: Bosses }) {
  return (
    <>
      <section className="tp-card q-list">
        <h2 className="q-title">Battles</h2>
        {!bosses.results.length && (
          <div className="q-empty">
            <img src="/quests/trophy.webp" alt="" width="124" height="138" />
            <b>No battles yet.</b>
            <span>Fight a boss to see it here.</span>
          </div>
        )}
        {bosses.results.map((r) => (
          <Link key={r.session_id} href={`/session?id=${r.session_id}`} className="q-row">
            <span className="q-tile">{BOSS_ART[r.key] && <Art src={BOSS_ART[r.key]} />}</span>
            <span className="q-body">
              <span className="q-name capitalize">{r.won ? (r.medal ? <Medal kind={r.medal} /> : <Icon name="check" label="Won" />) : <Icon name="cross" label="Lost" />} {r.key}{r.scope_name && ` · ${r.scope_name}`}</span>
              <small className="capitalize">{r.tier} · {new Date(r.finished_at).toLocaleString()}</small>
            </span>
            <span className="q-pill">{r.correct}/{r.answered}</span>
          </Link>
        ))}
      </section>
      <section className="tp-card q-list">
        <h2 className="q-title">Missions completed</h2>
        {!quests.history.length && <p className="tp-note">None yet.</p>}
        {quests.history.map((h, i) => (
          <div key={i} className="q-row">
            <span className="q-tile"><Art src={pictureFor(h.name)} /></span>
            <span className="q-body"><span className="q-name">{h.name}{h.scope_name && `: ${h.scope_name}`}</span><small>{new Date(h.at).toLocaleDateString()}</small></span>
            <b className="q-pill">+{h.xp}</b>
          </div>
        ))}
      </section>
    </>
  );
}

const HEROES = {
  missions: ["/quests/missions-hero.webp", "Complete quests, earn XP and level up!", "target"],
  bosses: ["/quests/boss-hero.webp", "Take on special challenges and boss modes!", "crown"],
  history: ["/quests/history-hero.webp", "Look back at your battles and missions.", "history"],
} as const;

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

  const show = (t: (typeof TABS)[number]) => {
    setTab(t);
    // So that Back from a battle returns to the same tab.
    window.history.replaceState(null, "", `/quests?tab=${t}`);
  };

  return (
    <div className="tp q">
      <header className="tp-hero">
        <div>
          <h1>Quests</h1>
          <p>{HEROES[tab][1]}</p>
          <span className="tp-swoosh" aria-hidden="true" />
        </div>
        <img key={tab} className={`tp-art q-${tab}`} src={HEROES[tab][0]} alt="" />
      </header>
      <div className="q-tabs" role="tablist">
        {TABS.map((t) => <button key={t} role="tab" aria-selected={tab === t} className="q-tab capitalize" onClick={() => show(t)}><Line name={HEROES[t][2]} />{t}</button>)}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {!error && (!quests || !bosses) && <Skeleton />}
      {quests && tab === "missions" && <Missions data={quests} toBosses={() => show("bosses")} />}
      {bosses && tab === "bosses" && <Battles data={bosses} />}
      {quests && bosses && tab === "history" && <History quests={quests} bosses={bosses} />}
      {quests && bosses && (
        <Link href="/rewards" className="q-banner">
          <img src="/quests/trophy.webp" alt="" width="66" height="74" />
          <span><b>Keep Going!</b><small>Complete more quests and reach new milestones!</small></span>
          <span className="q-view">View Rewards<Line name="chevron" size={13} /></span>
        </Link>
      )}
      {progress && <Celebrate data={progress} missions={quests?.new} />}
    </div>
  );
}

export default function Page() {
  return <Shell><Suspense><Quests /></Suspense></Shell>;
}
