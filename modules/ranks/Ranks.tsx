"use client";
import Art from "@/ui/Art";
import Medal from "@/ui/Medal";
import Skeleton from "@/ui/Skeleton";
import { useEffect, useState } from "react";
import Shell, { useMe } from "@/shell/Shell";
import Avatar from "@/ui/Avatar";
import ReportPlayer from "@/ui/ReportPlayer";
import { chapterLabel, loadTree, type Subject } from "@/lib/curriculum";
import { rpc, supabase } from "@/lib/supabase";

type Row = { pid: string; rank: number; name: string; avatar: string | null; frame: string | null; accessory: string | null; level: string | null; value: number; answers: number | null; me: boolean };
type Board = { minimum: number | null; ranked: number; rows: Row[]; mine: { value: number; rank: number; listed: boolean } | null };

const METRICS = [["xp", "XP"], ["accuracy", "Accuracy"], ["badges", "Badges"], ["rating", "Rating"]] as const;
const PERIODS = [["day", "Today"], ["week", "This week"], ["month", "This month"], ["season", "This season"], ["all", "All time"]] as const;

function Ranks() {
  const me = useMe();
  const [metric, setMetric] = useState<(typeof METRICS)[number][0]>("xp");
  const [period, setPeriod] = useState("week");
  const [level, setLevel] = useState("");
  const [subject, setSubject] = useState("");
  const [chapter, setChapter] = useState("");
  const [tree, setTree] = useState<Subject[]>([]);
  const [shown, setShown] = useState(me.leaderboard);
  const [board, setBoard] = useState<Board | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { loadTree().then(setTree, () => {}); }, []);
  useEffect(() => {
    let live = true;
    setBoard(null);
    rpc<Board>("leaderboard", { p_metric: metric, p_period: period, p_level: level || null, p_subject: subject || null, p_chapter: chapter || null })
      .then((b) => { if (live) { setBoard(b); setError(""); } }, (e) => live && setError(e.message));
    return () => { live = false; };
  }, [metric, period, level, subject, chapter, shown]);

  const unit = (v: number) => (metric === "xp" ? `${v} XP` : metric === "accuracy" ? `${v}%` : metric === "rating" ? `${v} rating` : `${v} badges`);
  const scoped = metric === "xp" || metric === "accuracy";
  const picked = tree.find((s) => s.id === subject);
  const value = (v: string, list: readonly (readonly [string, string])[], on: (v: string) => void, label: string) => (
    <select className="input" aria-label={label} value={v} onChange={(e) => on(e.target.value)}>{list.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
  );

  return (
    <>
      <h1 className="text-2xl font-bold">Leaderboard</h1>
      <label className="card flex items-center gap-3 cursor-pointer">
        <input type="checkbox" checked={shown} disabled={me.role !== "student"} onChange={async (e) => {
          const on = e.target.checked;
          const { error } = await supabase.from("profiles").update({ leaderboard: on }).eq("id", me.id);
          if (error) setError(error.message);
          else setShown(on);
        }} />
        <span>Show me on the leaderboard<span className="muted block">{me.role !== "student" ? "Staff accounts are never ranked." : "Others see only your display name, picture, class and score. Off unless you turn it on."}</span></span>
      </label>
      <div className="flex gap-2" role="group" aria-label="Rank by">
        {METRICS.map(([v, l]) => <button key={v} className={`btn flex-1 min-w-0 !px-1 text-sm ${metric === v ? "chip-on" : ""}`} aria-pressed={metric === v} onClick={() => { setMetric(v); if (v === "badges" || v === "rating") { setSubject(""); setChapter(""); } }}>{l}</button>)}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {metric !== "rating" && value(period, PERIODS, setPeriod, "Period")}
        {value(level, [["", "All classes"], ["SSC", "SSC"], ["HSC", "HSC"]], (v) => { setLevel(v); setSubject(""); setChapter(""); }, "Class")}
        {scoped && value(subject, [["", "All subjects"], ...tree.filter((s) => !level || s.level === level).map((s) => [s.id, `${s.level} ${s.name}`] as const)], (v) => { setSubject(v); setChapter(""); }, "Subject")}
        {scoped && picked && value(chapter, [["", "All chapters"], ...picked.chapters.map((c) => [c.id, chapterLabel(c)] as const)], setChapter, "Chapter")}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {!board && !error && <Skeleton />}
      {board?.mine && <p className="card chip-on">You: <b>{unit(board.mine.value)}</b>{board.mine.listed ? ` · rank ${board.mine.rank}` : ` · would be rank ${board.mine.rank}`}</p>}
      {board && !board.mine && board.minimum && <p className="muted">Answer at least {board.minimum} questions in this period to get an accuracy rank.</p>}
      {board && !board.rows.length && <div className="card"><Art kind="list" /><p className="text-center">Nobody is ranked here yet.</p></div>}
      {board && board.rows.length > 0 && (
        <ol className="card stagger">
          {board.rows.map((r) => (
            <li key={r.rank} className={`flex items-center gap-3 py-2 ${r.me ? "font-bold" : ""}`}>
              <span className="w-8 text-center">{r.rank <= 3 ? <Medal kind={(["gold", "silver", "bronze"] as const)[r.rank - 1]} /> : r.rank}</span>
              <Avatar me={{ display_name: r.name, avatar: r.avatar, frame: r.frame, accessory: r.accessory, photo_path: r.me ? me.photo_path : null }} />
              <span className="flex-1 min-w-0 truncate">{r.name}{r.me && " (you)"}<span className="muted block text-xs">{r.level}{r.answers ? ` · ${r.answers} answers` : ""}</span></span>
              <span>{unit(r.value)}</span>
              {!r.me && <ReportPlayer id={r.pid} name={r.name} />}
            </li>
          ))}
        </ol>
      )}
      {board && board.ranked > 0 && board.ranked < 5 && <p className="muted">Only {board.ranked} ranked so far, so positions are provisional.</p>}
      <details className="card muted">
        <summary className="cursor-pointer min-h-11 content-center">How ranking works</summary>
        <p>Only students who turned it on are listed. XP and badges count what was earned in the period. Accuracy needs 50 answered questions (20 for Today). On a tie, more answers ranks first, then whoever reached the score earlier. Rating is this season&apos;s ranked Arena rating and needs 5 ranked matches. Suspended accounts are removed.</p>
      </details>
    </>
  );
}

export default function Page() {
  return <Shell><Ranks /></Shell>;
}
