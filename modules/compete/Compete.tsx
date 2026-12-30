"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useMe } from "@/shell/Shell";
import Avatar from "@/ui/Avatar";
import Celebrate, { Confetti } from "@/ui/Celebrate";
import RankEmblem from "@/ui/RankEmblem";
import { PLACEMENTS, nextTier, rankOf, type Home } from "@/lib/arena";
import { loadTree, type Subject } from "@/lib/curriculum";
import { rpc } from "@/lib/supabase";
import type { Tournament } from "@/lib/tournament";
import { levelProgress, type Progression } from "@/lib/xp";
import type { Quests } from "@/lib/quests";
import { ARROW, MODE_CARDS, art } from "./art";
import { resetIn, season, short, winStreak } from "./record";

const PLAY = <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12-7.500z" /></svg>;
const SWOOSH = <svg className="cp-swoosh" viewBox="0 0 250 22" fill="none" stroke="#6f4cf0" strokeLinecap="round" aria-hidden="true"><path strokeWidth="5" d="M20 18Q110 2 246 5" /><path strokeWidth="3" d="M3 15Q40 6 90 3" opacity=".6" /></svg>;

type Row = { pid: string; rank: number; name: string; avatar: string | null; frame: string | null; accessory: string | null; value: number; me: boolean };
type Scope = "global" | "friends" | "subject";

function Board() {
  const me = useMe();
  const [scope, setScope] = useState<Scope>("global");
  const [tree, setTree] = useState<Subject[]>([]);
  const [subject, setSubject] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [failed, setFailed] = useState(false);
  const subjects = tree.filter((s) => !me.level || s.level === me.level);
  const picked = subject || subjects[0]?.id || "";
  useEffect(() => { if (scope === "subject") loadTree().then(setTree, () => setFailed(true)); }, [scope]);
  useEffect(() => {
    if (scope === "friends" || (scope === "subject" && !picked)) return;
    let live = true;
    setRows(null);
    setFailed(false);
    rpc<{ rows: Row[] }>("leaderboard", { p_metric: "xp", p_period: "week", p_level: me.level || null, p_subject: scope === "subject" ? picked : null, p_chapter: null })
      .then((b) => live && setRows(b.rows.slice(0, 2)), () => live && setFailed(true));
    return () => { live = false; };
  }, [scope, picked, me.level]);

  return (
    <section className="cp-box cp-board" aria-labelledby="cp-board">
      <header>
        {art("practice/i-cup")}
        <h2 id="cp-board">Leaderboard</h2>
        <Link href="/ranks">View All {ARROW}</Link>
      </header>
      <div className="cp-seg" role="group" aria-label="Leaderboard">
        {(["global", "friends", "subject"] as const).map((k) => <button key={k} aria-pressed={scope === k} onClick={() => setScope(k)}>{k[0].toUpperCase() + k.slice(1)}</button>)}
      </div>
      {scope === "subject" && subjects.length > 0 && (
        <select aria-label="Subject" value={picked} onChange={(e) => setSubject(e.target.value)}>
          {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      )}
      {scope === "friends" ? (
        <p className="cp-empty">Friends ranking is coming soon.<Link href="/friends">Challenge a friend</Link></p>
      ) : failed ? <p className="cp-empty">Could not load the ranking.</p>
        : !rows ? <div className="skeleton h-16" role="status" aria-label="Loading" />
        : !rows.length ? <p className="cp-empty">Nobody is ranked this week yet.<Link href="/ranks">Join the leaderboard</Link></p>
        : (
          <ol>
            {rows.map((r) => (
              <li key={r.pid} data-me={r.me ? "1" : undefined}>
                <span className="cp-pos" data-rank={r.rank}>{r.rank}</span>
                <Avatar me={{ display_name: r.name, avatar: r.avatar, frame: r.frame, accessory: null }} />
                <span className="cp-name">{r.name}</span>
                <b>{short(r.value)} XP</b>
              </li>
            ))}
          </ol>
        )}
    </section>
  );
}

function DailyQuest({ quests, failed }: { quests: Quests | null; failed: boolean }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);
  const daily = quests?.active.filter((m) => m.period === "daily") ?? [];
  const m = daily.find((x) => !x.done) ?? daily[0];
  const share = m ? Math.min(100, Math.round((100 * m.progress) / m.target)) : 0;
  return (
    <section className="cp-box cp-quest" aria-labelledby="cp-quest">
      <header>
        {art("compete/quest")}
        <h2 id="cp-quest">Daily Quests</h2>
        <Link href="/quests">View All {ARROW}</Link>
      </header>
      {!m ? (failed || quests ? <p className="cp-empty">{failed ? "Could not load quests." : "No quest today."}</p> : <div className="skeleton h-16" role="status" aria-label="Loading" />) : (
        <Link href="/quests" className="cp-mission">
          <span className="cp-ring" style={{ ["--p" as string]: share }}><span>{art("practice/i-star")}</span></span>
          <span className="cp-mission-text">
            <b>{m.name}</b>
            <span>{Math.min(m.progress, m.target)} / {m.target}</span>
          </span>
          <span className="cp-xp">{m.done ? "Done ✓" : `+${m.xp} XP`}</span>
          <span className="cp-bar" role="progressbar" aria-label="Quest progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={share}><i style={{ width: `${share}%` }} /></span>
          <span className="cp-reset">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
            Resets in {resetIn(m.ends, now)}
          </span>
          {art("compete/gift", "cp-gift")}
        </Link>
      )}
    </section>
  );
}

function Compete() {
  const [arena, setArena] = useState<Home | null>(null);
  const [cups, setCups] = useState<Tournament[] | null>(null);
  const [quests, setQuests] = useState<Quests | null>(null);
  const [questsFailed, setQuestsFailed] = useState(false);
  const [progress, setProgress] = useState<Progression | null>(null);
  const [error, setError] = useState("");
  const [about, setAbout] = useState(false);
  const [today, setToday] = useState(false);
  useEffect(() => {
    rpc<Home>("arena_home").then(setArena, (e) => setError(e.message));
    rpc<{ items: Tournament[] }>("tournaments_list").then((d) => setCups(d.items), () => {});
    // Quests settle first, so the XP they pay is already in the level below.
    (async () => {
      const q = await rpc<Quests>("my_quests").catch(() => null);
      setQuests(q);
      setQuestsFailed(!q);
      const p = await rpc<Progression>("my_progression").catch(() => null);
      if (p) setProgress({ ...p, leveled_up: p.leveled_up || (!!q && p.level > q.level_before) });
    })();
  }, []);

  const r = arena?.rating;
  const games = r?.games ?? 0;
  const rank = rankOf(r?.rating ?? 1000, games);
  const next = rank ? nextTier(r!.rating) : null;
  const left = Math.max(0, PLACEMENTS - games);
  // A promotion is celebrated once on this device.
  const [promoted, setPromoted] = useState(false);
  useEffect(() => {
    if (!rank) return;
    try {
      const seen = localStorage.getItem("seenRank");
      setPromoted(seen !== null && rank.from > Number(seen));
      localStorage.setItem("seenRank", String(rank.from));
    } catch {}
  }, [rank]);

  const live = cups?.some((t) => t.status === "running");
  const soon = !live && cups?.some((t) => t.status === "published");
  const level = progress && levelProgress(progress.xp, progress.level, progress.step);

  return (
    <div className="cp-wrap">
      <div className="cp">
        <div className="cp-hero">
          {art("practice/leaf-cluster", "cp-leaf")}
          <h1>Compete</h1>
          <p>Play. Challenge. Excel.</p>
          {SWOOSH}
        </div>

        {error && <p className="error" role="alert">{error}</p>}
        {promoted && rank && (
          <section className="cp-box cp-promoted" role="status">
            <Confetti />
            <RankEmblem rank={rank} size={96} className="emblem-in" />
            <h2>Promoted to {rank.name}</h2>
            <p>{rank.about}</p>
          </section>
        )}

        <section className="cp-box cp-arena" aria-labelledby="cp-arena" aria-busy={!arena && !error}>
          <span className="cp-season">{art("practice/i-crown")}SEASON {season()}</span>
          <button className="cp-rank" aria-expanded={about} aria-controls="cp-about" onClick={() => setAbout(!about)}>
            {arena ? rank?.name ?? "Unranked" : "…"} <span aria-hidden="true">i</span><span className="sr-only">About ranks</span>
          </button>
          <span className="cp-shield">
            {art("compete/shield")}
            {rank ? <RankEmblem rank={rank} size={64} className="cp-emblem" /> : <b aria-hidden="true">?</b>}
          </span>
          <div className="cp-mine">
            <h2 id="cp-arena">Your Arena</h2>
            <p>{!arena ? "Loading your record…" : left ? <>Complete {left} {games ? "more " : ""}{left === 1 ? "match" : "matches"} to unlock your rank!</> : next ? <>{next.need} points to {next.name}</> : "You hold the top rank."}</p>
            <span className="cp-dots" role="progressbar" aria-label={rank ? "Progress to next rank" : "Placement matches played"} aria-valuemin={0} aria-valuemax={PLACEMENTS} aria-valuenow={rank ? Math.round(((next?.percent ?? 100) / 100) * PLACEMENTS) : games}>
              {Array.from({ length: PLACEMENTS }, (_, i) => <i key={i} data-on={(rank ? i < Math.round(((next?.percent ?? 100) / 100) * PLACEMENTS) : i < games) ? "1" : undefined} />)}
            </span>
          </div>
          <dl className="cp-stats">
            <div>{art("compete/swords")}<dd>{arena ? games : "–"}</dd><dt>Matches</dt></div>
            <div>{art("practice/i-cup")}<dd>{rank ? r!.rating : "–"}</dd><dt>Rating</dt></div>
            <div>{art("compete/flame")}<dd>{arena ? winStreak(arena.history) : "–"}</dd><dt>Win Streak</dt></div>
          </dl>
          <Link href={arena?.live ? `/arena/match?id=${arena.live}` : "/arena"} className="cp-play">
            {PLAY}{arena?.live ? "REJOIN MATCH" : "PLAY NOW"}{ARROW}
          </Link>
          {art("practice/leaf-sprig", "cp-sprig cp-sprig-l")}
          {art("practice/leaf-sprig", "cp-sprig cp-sprig-r")}
        </section>
        {about && (
          <div id="cp-about" className="cp-box cp-info">
            <p>Play {PLACEMENTS} ranked matches to get your first rank. After that, ranked wins raise your rating and losses lower it. Quick matches never change it. The win streak counts your latest wins in a row.</p>
            <Link href="/compete/more">See your record {ARROW}</Link>
          </div>
        )}

        <div className="cp-head">
          {art("compete/gamepad")}
          <h2>Game Modes</h2>
          <Link href="/compete/more">Explore All {ARROW}</Link>
        </div>
        <div className="cp-tiles">
          {MODE_CARDS.map((m) => (
            <Link key={m.href} href={m.href} className="cp-tile" data-tone={m.tone}>
              {art(m.icon)}
              <b>{m.name.map((w) => <span key={w}>{w}</span>)}</b>
              <small>{m.about}</small>
              <i>{ARROW}</i>
            </Link>
          ))}
        </div>

        <Link href="/tournaments" className="cp-cup">
          {(live || soon) && <span className="cp-live" data-live={live ? "1" : undefined}>{live ? "LIVE NOW" : "COMING UP"}</span>}
          <b>Tournaments</b>
          <span className="cp-cup-about">Compete in special events &amp; win big!</span>
          <span className="cp-explore">Explore {ARROW}</span>
        </Link>

        <div className="cp-duo">
          <DailyQuest quests={quests} failed={questsFailed} />
          <Board />
        </div>

        {progress && level && (
          <section className="cp-box cp-level" aria-label={`Level ${progress.level}`}>
            <span className="cp-hex">{art("compete/level")}<span>{art("practice/i-crown")}<b>Lv. {progress.level}</b></span></span>
            <div>
              <b>{level.into} / {level.need} XP</b>
              <span className="cp-bar" role="progressbar" aria-label="Progress to next level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={level.percent}><i style={{ width: `${level.percent}%` }} /></span>
              <button aria-expanded={today} onClick={() => setToday(!today)}>+{progress.today_xp} XP today <span aria-hidden="true">i</span></button>
              {today && <p>XP comes from correct answers, finished tests, quests and matches. Day streak: {progress.streak}.{progress.multiplier > 100 && ` Streak bonus ×${progress.multiplier / 100}.`}</p>}
            </div>
            <Link href="/rewards">Level Up <span aria-hidden="true">↑</span></Link>
          </section>
        )}
        {progress && <Celebrate data={progress} missions={quests?.new} />}
      </div>
    </div>
  );
}

export default function Page() {
  return <Compete />;
}
