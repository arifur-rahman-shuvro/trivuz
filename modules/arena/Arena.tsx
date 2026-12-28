"use client";
import Art from "@/ui/Art";
import RankEmblem from "@/ui/RankEmblem";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Shell, { useMe } from "@/shell/Shell";
import { chapterLabel, loadTree, type Subject } from "@/lib/curriculum";
import { rpc } from "@/lib/supabase";
import { FORMATS, MODES, PLACEMENTS, nextTier, place, rankOf, type Format, type Home, type Kind, type Mode } from "@/lib/arena";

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
  useEffect(() => {
    rpc<Home>("arena_home").then(setHome, (e) => setError(e.message));
    loadTree().then(setTree, () => {});
    // Compete's mode tiles open this page with the choice already made.
    const q = new URLSearchParams(window.location.search);
    const m = q.get("mode") as Mode, f = q.get("format") as Format;
    if (m in MODES && m !== "private") setMode(m);
    if (f in FORMATS && (f !== "survival" || m !== "ranked")) setFormat(f);
  }, []);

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

  return (
    <>
      <h1 className="text-2xl font-bold">Arena</h1>
      {home && (
        <section className="card flex items-center justify-between gap-3">
          <RankEmblem rank={rankOf(r?.rating ?? 1000, games)} size={56} />
          <div className="flex-1">
            <div className="text-xl font-bold">{rankOf(r?.rating ?? 1000, games)?.name ?? "Unranked"}</div>
            <p className="muted">{games < PLACEMENTS ? `Placement: ${games} of ${PLACEMENTS} ranked matches` : next ? `${next.need} points to ${next.name}` : "Top tier"}</p>
          </div>
          {games >= PLACEMENTS && <div className="text-right"><div className="text-xl font-bold">{r!.rating}</div><p className="muted">{r!.wins} of {games} won</p></div>}
        </section>
      )}
      {home?.live && <Link href={`/arena/match?id=${home.live}`} className="btn btn-primary w-full">Return to your running match</Link>}

      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Match type">
        {(Object.keys(MODES) as Mode[]).filter((k) => k !== "private").map((k) => (
          <button key={k} aria-pressed={mode === k} className={`card text-left cursor-pointer ${mode === k ? "chip-on" : ""}`}
            onClick={() => { setMode(k); if (k === "ranked" && format === "survival") setFormat("standard"); }}>
            <b className="block">{MODES[k][0]}</b><span className="muted text-xs">{MODES[k][1]}</span>
          </button>
        ))}
      </div>

      <section className="card space-y-2">
        <label className="block font-semibold">Battle style
          <select className="input font-normal" value={format} onChange={(e) => setFormat(e.target.value as Format)}>
            {(Object.keys(FORMATS) as Format[]).filter((k) => mode !== "ranked" || k !== "survival").map((k) => <option key={k} value={k}>{FORMATS[k][0]}</option>)}
          </select>
        </label>
        <p className="muted">{FORMATS[format][1]}</p>
        <select className="input" aria-label="Subject" value={subject} onChange={(e) => { setSubject(e.target.value); setChapter(""); setTopic(""); }}>
          <option value="">All subjects (mixed)</option>
          {subjects.map((x) => <option key={x.id} value={x.id}>{me.level ? x.name : `${x.level} ${x.name}`}</option>)}
        </select>
        {s && (
          <select className="input" aria-label="Chapter" value={chapter} onChange={(e) => { setChapter(e.target.value); setTopic(""); }}>
            <option value="">All chapters</option>
            {s.chapters.map((x) => <option key={x.id} value={x.id}>{chapterLabel(x)}</option>)}
          </select>
        )}
        {c && (
          <select className="input" aria-label="Topic" value={topic} onChange={(e) => setTopic(e.target.value)}>
            <option value="">All topics</option>
            {c.topics.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        )}
      </section>

      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn btn-primary w-full" disabled={busy} onClick={find}>{busy ? "Searching…" : "Find a match"}</button>
      <p className="muted">Opponents are other students online now. They see your name only if you are on the leaderboard.</p>

      <h2 className="font-semibold">Match history</h2>
      {home && !home.history.length && <><Art kind="matches" /><p className="muted text-center empty">No matches yet.</p></>}
      {home?.history.map((h) => (
        <Link key={h.id} href={`/arena/match?id=${h.id}`} className="card flex items-center justify-between gap-3">
          <span className="min-w-0">
            <b className="block">{h.mode === "ffa" ? (h.placement ? `${place(h.placement)} place` : "Left") : h.outcome === "win" ? "Won" : h.outcome === "draw" ? "Draw" : "Lost"} · {MODES[h.mode][0]}</b>
            <span className="muted block truncate">{FORMATS[h.format][0]} · {h.scope_name ?? "Mixed"} · {new Date(h.at).toLocaleDateString()}</span>
          </span>
          <span className="text-right"><b className="block">{h.correct}/{h.total}</b>{!!h.delta && <span className="muted">{h.delta > 0 ? "+" : ""}{h.delta}</span>}</span>
        </Link>
      ))}
    </>
  );
}

export default function Page() {
  return <Shell><Arena /></Shell>;
}
