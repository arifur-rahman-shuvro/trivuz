/* eslint-disable @next/next/no-img-element */
"use client";
import Art from "@/ui/Art";
import RankEmblem from "@/ui/RankEmblem";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import Shell, { useMe } from "@/shell/Shell";
import { chapterLabel, loadTree, type Subject } from "@/lib/curriculum";
import { rpc } from "@/lib/supabase";
import { Glyph, Hero, PATHS, Retry } from "@/modules/play/parts";
import { Field } from "@/modules/play/settings";
import { FORMATS, MODES, PLACEMENTS, nextTier, place, rankOf, type Format, type Home, type Kind, type Mode } from "@/lib/arena";

const MODE_ART: Record<Exclude<Mode, "private">, string> = { quick: "/practice/i-bolt.webp", ranked: "/practice/i-cup.webp", team: "/play/trio.webp", ffa: "/play/globe.webp" };

function Arena() {
  const me = useMe();
  const router = useRouter();
  const [home, setHome] = useState<Home | null>(null);
  const [tree, setTree] = useState<Subject[]>([]);
  const [mode, setMode] = useState<Mode>("quick");
  const [format, setFormat] = useState<Format>("standard");
  const [subject, setSubject] = useState("");
  const [chapter, setChapter] = useState("");
  const [topic, setTopic] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [all, setAll] = useState(false);
  const loadHome = useCallback(() => { setError(""); rpc<Home>("arena_home").then(setHome, (e) => setError(e.message)); }, []);
  useEffect(() => {
    loadHome();
    loadTree().then(setTree, () => {});
    // Compete's mode tiles open this page with the choice already made.
    const q = new URLSearchParams(window.location.search);
    const m = q.get("mode") as Mode, f = q.get("format") as Format;
    if (m in MODES && m !== "private") setMode(m);
    if (f in FORMATS && (f !== "survival" || m !== "ranked")) setFormat(f);
  }, [loadHome]);

  const subjects = tree.filter((s) => !me.level || s.level === me.level);
  const s = subjects.find((x) => x.id === subject);
  const c = s?.chapters.find((x) => x.id === chapter);
  const kind: Kind = topic ? "topic" : chapter ? "chapter" : subject ? "subject" : "mixed";

  async function find() {
    setBusy(true);
    setError("");
    try {
      const scope = topic || chapter || subject || null;
      const id = await rpc<string>("join_match", { p_mode: mode, p_format: format, p_kind: kind, p_scope: scope });
      router.push(`/arena/match?id=${id}&kind=${kind}${scope ? `&scope=${scope}` : ""}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  const r = home?.rating;
  const games = r?.games ?? 0;
  const next = r && games >= PLACEMENTS ? nextTier(r.rating) : null;

  const history = home?.history ?? [];

  return (
    <div className="tp pl">
      <Hero title="Arena" text="Challenge. Compete. Rank higher!" art="star-trophy" />
      {!home && error && <Retry error={error} retry={loadHome} />}
      {home && (
        <section className="tp-card pl-row">
          <RankEmblem rank={rankOf(r?.rating ?? 1000, games)} size={56} />
          <div className="pl-grow">
            <b className="text-xl">{rankOf(r?.rating ?? 1000, games)?.name ?? "Unranked"}</b>
            <small>{games < PLACEMENTS ? `Placement: ${games} of ${PLACEMENTS} ranked matches` : next ? `${next.need} points to ${next.name}` : "Top tier"}</small>
          </div>
          {games >= PLACEMENTS && <div className="text-right"><b className="text-xl">{r!.rating}</b><small className="tp-note block">{r!.wins} of {games} won</small></div>}
        </section>
      )}
      {home?.live && <Link href={`/arena/match?id=${home.live}`} className="tp-cta">Return to your running match</Link>}

      <div className="pl-modes" role="group" aria-label="Match type">
        {(Object.keys(MODE_ART) as (keyof typeof MODE_ART)[]).map((k) => (
          <button type="button" key={k} aria-pressed={mode === k} className={`pl-mode pl-${k}`}
            onClick={() => { setMode(k); if (k === "ranked" && format === "survival") setFormat("standard"); }}>
            <img src={MODE_ART[k]} alt="" />
            <b>{MODES[k][0]}</b><small>{MODES[k][1]}</small>
            <span aria-hidden="true"><Glyph d={mode === k ? "M5 12.500l4.500 4.500L19 7" : PATHS.arrow} size={16} /></span>
          </button>
        ))}
      </div>

      <section className="tp-card pl-stack">
        <div>
          <h2 className="pl-star"><img src="/practice/i-star.webp" alt="" />Battle style</h2>
          <p className="tp-note">Choose your preferred mode</p>
        </div>
        <Field icon={<img src="/compete/swords.webp" alt="" />}>
          <select aria-label="Battle style" value={format} onChange={(e) => setFormat(e.target.value as Format)}>
            {(Object.keys(FORMATS) as Format[]).filter((k) => mode !== "ranked" || k !== "survival").map((k) => <option key={k} value={k}>{FORMATS[k][0]}</option>)}
          </select>
        </Field>
        <p className="pl-fact"><img src="/progress/stopwatch-speed.webp" alt="" />{FORMATS[format][1]}</p>
        <Field icon={<Glyph d={PATHS.people} size={22} />}>
          <select aria-label="Subject" value={subject} onChange={(e) => { setSubject(e.target.value); setChapter(""); setTopic(""); }}>
            <option value="">All subjects (mixed)</option>
            {subjects.map((x) => <option key={x.id} value={x.id}>{me.level ? x.name : `${x.level} ${x.name}`}</option>)}
          </select>
        </Field>
        {s && (
          <Field icon={<img src="/practice/book.webp" alt="" />}>
            <select aria-label="Chapter" value={chapter} onChange={(e) => { setChapter(e.target.value); setTopic(""); }}>
              <option value="">All chapters</option>
              {s.chapters.map((x) => <option key={x.id} value={x.id}>{chapterLabel(x)}</option>)}
            </select>
          </Field>
        )}
        {c && (
          <Field icon={<img src="/practice/i-target.webp" alt="" />}>
            <select aria-label="Topic" value={topic} onChange={(e) => setTopic(e.target.value)}>
              <option value="">All topics</option>
              {c.topics.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </Field>
        )}
      </section>

      {home && error && <p className="error" role="alert">{error}</p>}
      <button type="button" className="tp-cta pl-find" disabled={busy} onClick={find}><Glyph d={PATHS.play} /> {busy ? "Searching…" : "Find a match"}</button>
      <p className="tp-card pl-row tp-note"><span className="pl-badge" aria-hidden="true"><Glyph d={PATHS.info} size={22} /></span><span className="pl-grow">Opponents are other students online now. They see your name only if you are on the leaderboard.</span></p>

      <div className="pl-head">
        <h2 className="tp-h2">Match history</h2>
        {history.length > 5 && <button type="button" className="pl-pill" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Show less" : "See all"} <Glyph d={PATHS.arrow} size={14} /></button>}
      </div>
      {home && !history.length && <div className="tp-card"><Art kind="matches" /><p className="muted text-center">No matches yet.</p></div>}
      {(all ? history : history.slice(0, 5)).map((h) => (
        <Link key={h.id} href={`/arena/match?id=${h.id}`} className="tp-card pl-row">
          <span className="pl-grow">
            <b>{h.mode === "ffa" ? (h.placement ? `${place(h.placement)} place` : "Left") : h.outcome === "win" ? "Won" : h.outcome === "draw" ? "Draw" : "Lost"} · {MODES[h.mode][0]}</b>
            <small>{FORMATS[h.format][0]} · {h.scope_name ?? "Mixed"} · {new Date(h.at).toLocaleDateString()}</small>
          </span>
          <span className="pl-score">{h.correct}/{h.total}{!!h.delta && <small>{h.delta > 0 ? "+" : ""}{h.delta}</small>}</span>
        </Link>
      ))}
    </div>
  );
}

export default function Page() {
  return <Shell><Arena /></Shell>;
}
