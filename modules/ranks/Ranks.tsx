/* eslint-disable @next/next/no-img-element */
"use client";
import Link from "next/link";
import { Glyph, Hero, PATHS, Retry } from "@/modules/play/parts";
import { Field } from "@/modules/play/settings";
import Medal from "@/ui/Medal";
import Skeleton from "@/ui/Skeleton";
import { useCallback, useEffect, useState } from "react";
import Shell, { useMe } from "@/shell/Shell";
import Avatar from "@/ui/Avatar";
import ReportPlayer from "@/ui/ReportPlayer";
import { chapterLabel, loadTree, type Subject } from "@/lib/curriculum";
import { rpc, supabase } from "@/lib/supabase";

type Row = { pid: string; rank: number; name: string; avatar: string | null; frame: string | null; accessory: string | null; level: string | null; value: number; answers: number | null; me: boolean };
type Board = { minimum: number | null; ranked: number; rows: Row[]; mine: { value: number; rank: number; listed: boolean } | null };

const METRICS = [["xp", "XP"], ["accuracy", "Accuracy"], ["badges", "Badges"], ["rating", "Rating"]] as const;
const PERIODS = [["day", "Today"], ["week", "This week"], ["month", "This month"], ["season", "This season"], ["all", "All time"]] as const;

const CAP = "M2 9l10-5 10 5-10 5zM6 11.500V16c3 2.500 9 2.500 12 0v-4.500M22 9v6";
const EMPTY: Record<(typeof METRICS)[number][0], [string, string, string, string]> = {
  xp: ["Complete more quizzes and climb the leaderboard!", "Start practising", "/practice", "empty-xp"],
  accuracy: ["Complete more quizzes and improve your accuracy!", "Start practising", "/practice", "empty-accuracy"],
  badges: ["Complete more quizzes and earn badges!", "Start practising", "/practice", "empty-badges"],
  rating: ["Play 5 ranked matches to get a rating rank!", "Play ranked", "/arena?mode=ranked", "empty-rating"],
};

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
  const [tries, setTries] = useState(0);
  const retry = useCallback(() => { setError(""); setTries((n) => n + 1); }, []);
  useEffect(() => {
    let live = true;
    setBoard(null);
    setError("");
    rpc<Board>("leaderboard", { p_metric: metric, p_period: period, p_level: level || null, p_subject: subject || null, p_chapter: chapter || null })
      .then((b) => { if (live) setBoard(b); }, (e) => live && setError(e.message));
    return () => { live = false; };
  }, [metric, period, level, subject, chapter, shown, tries]);
  const [saveError, setSaveError] = useState("");

  const unit = (v: number) => (metric === "xp" ? `${v} XP` : metric === "accuracy" ? `${v}%` : metric === "rating" ? `${v} rating` : `${v} badges`);
  const scoped = metric === "xp" || metric === "accuracy";
  const picked = tree.find((s) => s.id === subject);
  const value = (icon: string, v: string, list: readonly (readonly [string, string])[], on: (v: string) => void, label: string, wide = false) => (
    <div className={wide ? "col-span-2" : ""}>
      <Field icon={<Glyph d={icon} size={21} />}>
        <select aria-label={label} value={v} onChange={(e) => on(e.target.value)}>{list.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      </Field>
    </div>
  );
  const [text, action, href, art] = EMPTY[metric];

  return (
    <div className="tp pl">
      <Hero title="Leaderboard" text="See who's the best!" art="board-hero" folder="boards" wide />
      <label className="tp-card tp-push">
        <input type="checkbox" checked={shown} disabled={me.role !== "student"} onChange={async (e) => {
          const on = e.target.checked;
          setSaveError("");
          const { error } = await supabase.from("profiles").update({ leaderboard: on }).eq("id", me.id);
          if (error) setSaveError(error.message);
          else setShown(on);
        }} />
        <span><b>Show me on the leaderboard</b><small>{me.role !== "student" ? "Staff accounts are never ranked." : "Others see only your display name, picture, class and score. Off unless you turn it on."}</small></span>
      </label>
      {saveError && <p className="error" role="alert">{saveError}</p>}
      <div className="pl-tabs pl-metrics" role="group" aria-label="Rank by">
        {METRICS.map(([v, l]) => <button key={v} type="button" className="tp-chip" aria-pressed={metric === v} onClick={() => { setMetric(v); if (v === "badges" || v === "rating") { setSubject(""); setChapter(""); } }}>{l}</button>)}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {metric !== "rating" && value(PATHS.calendar, period, PERIODS, setPeriod, "Period")}
        {value(CAP, level, [["", "All classes"], ["SSC", "SSC"], ["HSC", "HSC"]], (v) => { setLevel(v); setSubject(""); setChapter(""); }, "Class")}
        {scoped && value(PATHS.people, subject, [["", "All subjects"], ...tree.filter((s) => !level || s.level === level).map((s) => [s.id, `${s.level} ${s.name}`] as const)], (v) => { setSubject(v); setChapter(""); }, "Subject", true)}
        {scoped && picked && value(CAP, chapter, [["", "All chapters"], ...picked.chapters.map((c) => [c.id, chapterLabel(c)] as const)], setChapter, "Chapter", true)}
      </div>
      {error && <Retry error={error} retry={retry} />}
      {!board && !error && <Skeleton />}
      {board?.mine && <p className="tp-card pl-mine">You: <b>{unit(board.mine.value)}</b>{board.mine.listed ? ` · rank ${board.mine.rank}` : ` · would be rank ${board.mine.rank}`}</p>}
      {board && !board.mine && board.minimum && <p className="tp-card pl-row pl-hint"><span className="pl-badge" aria-hidden="true"><Glyph d={PATHS.info} size={22} /></span><span className="pl-grow">Answer at least {board.minimum} questions in this period to get an accuracy rank.</span></p>}
      {board && !board.rows.length && (
        <section className="tp-card pl-none">
          <img key={art} src={`/boards/${art}.webp`} alt="" />
          <h2>Nobody is ranked here yet.</h2>
          <p>{text}</p>
          <Link href={href} className="pl-pill pl-solid">{action} <Glyph d={PATHS.arrow} size={14} /></Link>
        </section>
      )}
      {board && board.rows.length > 0 && (
        <ol className="space-y-2">
          {board.rows.map((r) => (
            <li key={r.rank} className={`tp-card pl-row pl-rank ${r.me ? "pl-you" : ""}`}>
              <span className="w-7 flex-none text-center font-extrabold">{r.rank <= 3 ? <Medal kind={(["gold", "silver", "bronze"] as const)[r.rank - 1]} /> : r.rank}</span>
              <Avatar me={{ display_name: r.name, avatar: r.avatar, frame: r.frame, accessory: r.accessory, photo_path: r.me ? me.photo_path : null }} />
              <span className="pl-grow"><b>{r.name}{r.me && " (you)"}</b><small>{r.level}{r.answers ? ` · ${r.answers} answers` : ""}</small></span>
              <span className="pl-score">{unit(r.value)}</span>
              {!r.me && <ReportPlayer id={r.pid} name={r.name} />}
            </li>
          ))}
        </ol>
      )}
      {board && board.ranked > 0 && board.ranked < 5 && <p className="tp-note">Only {board.ranked} ranked so far, so positions are provisional.</p>}
      <details className="tp-card pl-how">
        <summary><i aria-hidden="true">+</i>How ranking works<Glyph d="M9 5l7 7-7 7" size={20} /></summary>
        <p>Only students who turned it on are listed. XP and badges count what was earned in the period. Accuracy needs 50 answered questions (20 for Today). On a tie, more answers ranks first, then whoever reached the score earlier. Rating is this season&apos;s ranked Arena rating and needs 5 ranked matches. Suspended accounts are removed.</p>
      </details>
    </div>
  );
}

export default function Page() {
  return <Shell><Ranks /></Shell>;
}
