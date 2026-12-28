"use client";
import Link from "next/link";
import Shell from "@/shell/Shell";
import { rpc } from "@/lib/supabase";
import { useStart } from "./useStart";

/* eslint-disable @next/next/no-img-element */
const art = (name: string, className: string) => <img src={`/practice/${name}.webp`} alt="" aria-hidden="true" className={className} />;
const ARROW = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6" /></svg>;
const TICKS = <svg className="pp-ticks" viewBox="0 0 30 30" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" aria-hidden="true"><path d="m5 4 2 9M17 5l-5 10M27 17l-9 5" /></svg>;
const SWOOSH = <svg className="pp-swoosh" viewBox="0 0 170 22" fill="none" stroke="#6f4cf0" strokeLinecap="round" aria-hidden="true"><path strokeWidth="5" d="M22 19Q80 3 166 5" /><path strokeWidth="3" d="M3 15Q28 6 62 3" opacity=".6" /></svg>;
const Spark = ({ className }: { className: string }) => <svg className={`pp-spark ${className}`} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M10 0c1 6 4 9 10 10-6 1-9 4-10 10-1-6-4-9-10-10 6-1 9-4 10-10z" /></svg>;

function Practice() {
  const { everything, ready, loaded, busy, error, open, create } = useStart();
  const off = !ready || !!busy;

  return (
    <div className="pp-wrap">
      <div className="pp">
        <div className="pp-hero">
          {art("leaf-cluster", "pp-leaf")}
          {art("hero", "pp-heroart")}
          <Spark className="pp-s1" /><Spark className="pp-s2" />
          <h1>Practice</h1>
          <p>Sharpen your knowledge,<br />boost your confidence!</p>
          {SWOOSH}
        </div>

        {error && <p className="error" role="alert">{error}</p>}
        {loaded && !ready && <p className="pp-note">No questions for your class yet.</p>}

        <button className="pp-card pp-quick" disabled={off} aria-busy={busy === "quick"} onClick={() => create("quick", everything, 10, "tutor")}>
          {art("clipboard", "pp-art")}
          <span className="pp-text"><b>Quick 10</b><span>Answer 10 questions<br />in a flash!</span></span>
          <span className="pp-start">{busy === "quick" ? "Starting…" : <>Start Now {ARROW}</>}</span>
          {TICKS}
        </button>

        <div className="pp-pair">
          <Link href="/practice/full" className="pp-card pp-full">
            {art("book", "pp-art")}
            <span className="pp-text"><b>Full Exam</b><span>Practice full<br />SSC/HSC exam!</span></span>
            <span className="pp-go">{ARROW}</span>
            {TICKS}
          </Link>
          <Link href="/practice/custom" className="pp-card pp-custom">
            {art("i-gear", "pp-art")}
            <span className="pp-text"><b>Custom<br />Exam</b><span>Create your own<br />exam</span></span>
            <span className="pp-go">{ARROW}</span>
            {TICKS}
          </Link>
        </div>

        <div className="pp-head">
          {art("i-star", "")}
          <h2>Practice Features</h2>
          <Link href="/practice/explore">Explore All {ARROW}</Link>
        </div>

        <div className="pp-tiles">
          <button className="pp-tile" disabled={off} aria-busy={busy === "daily"} onClick={() => open("daily", () => rpc<string>("start_daily_challenge"))}>
            {art("i-target", "")}<span>{busy === "daily" ? "Starting…" : <>Daily<br />Challenge</>}</span>
          </button>
          <Link href="/exams" className="pp-tile">{art("i-cup", "")}<span>Mock<br />Exams</span></Link>
          <Link href="/practice/custom" className="pp-tile">{art("i-bolt", "")}<span>Topic<br />Practice</span></Link>
          <Link href="/practice/images" className="pp-tile">{art("i-picture", "")}<span>Image<br />Based Qs</span></Link>
          <Link href="/history" className="pp-tile">{art("i-bars", "")}<span>Previous<br />Tests</span></Link>
        </div>

        <div className="pp-card pp-banner">
          {art("trophy", "pp-art")}
          <p>Practice Today,<br />Score Better Tomorrow!</p>
          {SWOOSH}
          <Spark className="pp-s3" /><Spark className="pp-s4" />
          <button className="pp-badge" disabled={off} aria-busy={busy === "mission"} aria-label="You've got this! Start your 10-minute mission" onClick={() => open("mission", () => rpc<string>("start_mission"))}>
            {art("i-crown", "")}{busy === "mission" ? "Starting…" : "You’ve got this!"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Page() {
  return <Shell><Practice /></Shell>;
}
