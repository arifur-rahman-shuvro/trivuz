"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Shell from "@/shell/Shell";
import SessionList, { type SessionRow } from "@/ui/SessionList";
import WeakTopics from "@/ui/WeakTopics";
import { rpc } from "@/lib/supabase";
import Back from "./Back";
import { useStart } from "./useStart";

const TABS = ["All", "Quick", "Syllabus", "Special", "Exams"] as const;
type Activity = { title: string; sub: string; icon: string; href?: string; start?: () => void; soon?: boolean };

function Explore() {
  const { everything, ready, busy, error, open, create } = useStart();
  const [tab, setTab] = useState<(typeof TABS)[number]>("All");
  const [recent, setRecent] = useState<SessionRow[]>([]);
  useEffect(() => { rpc<SessionRow[]>("my_sessions").then((r) => setRecent(r.slice(0, 3)), () => {}); }, []);

  const groups: Record<Exclude<(typeof TABS)[number], "All">, Activity[]> = {
    Quick: [
      { title: "Quick 10", sub: "10 questions", icon: "i-bolt", start: () => create("Quick 10", everything, 10, "tutor") },
      { title: "Daily Challenge", sub: "Today's 10", icon: "i-target", start: () => open("Daily Challenge", () => rpc<string>("start_daily_challenge")) },
      { title: "5-Minute Practice", sub: "5 timed questions", icon: "i-bars", start: () => create("5-Minute Practice", everything, 5, "timed") },
      { title: "Random Questions", sub: "20 mixed questions", icon: "i-star", start: () => create("Random Questions", everything, 20, "tutor") },
    ],
    Syllabus: [
      { title: "Full SSC / HSC", sub: "Whole syllabus", icon: "book", href: "/practice/full" },
      { title: "Subject-wise", sub: "Pick subjects", icon: "i-gear", href: "/practice/custom" },
      { title: "Chapter-wise", sub: "Pick chapters", icon: "i-gear", href: "/practice/custom" },
      { title: "Topic-wise", sub: "Pick topics", icon: "i-bolt", href: "/practice/custom" },
    ],
    Special: [
      { title: "Image-based Qs", sub: "Coming soon", icon: "i-picture", href: "/practice/images", soon: true },
      { title: "Concept Practice", sub: "Coming soon", icon: "i-target", soon: true },
      { title: "Due Revision", sub: "What is due today", icon: "i-star", href: "/revise" },
    ],
    Exams: [
      { title: "Mock Exams", sub: "Published exams", icon: "i-cup", href: "/exams" },
      { title: "Custom Exam", sub: "Your own test", icon: "i-gear", href: "/practice/custom" },
      { title: "Timed Tests", sub: "1 minute each", icon: "clipboard", href: "/practice/custom?mode=timed" },
      { title: "Previous Tests", sub: "Your history", icon: "i-bars", href: "/history" },
    ],
  };

  const tile = (a: Activity) => {
    const body = <><img src={`/practice/${a.icon}.webp`} alt="" aria-hidden="true" /><b>{busy === a.title ? "Starting…" : a.title}</b><small>{a.sub}</small></>;
    return a.href
      ? <Link key={a.title} href={a.href} className="pp-act" data-soon={a.soon ? "1" : undefined}>{body}</Link>
      : <button key={a.title} className="pp-act" data-soon={a.soon ? "1" : undefined} disabled={a.soon || !ready || !!busy} onClick={a.start}>{body}</button>;
  };

  return (
    <div className="pp-sub">
      <Back title="Explore All" />
      <div className="pp-tabs" role="group" aria-label="Category">
        {TABS.map((t) => <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</button>)}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {tab === "All" && (
        <button className="pp-row" disabled={!ready || !!busy} onClick={() => open("mission", () => rpc<string>("start_mission"))}>
          <img src="/practice/clipboard.webp" alt="" aria-hidden="true" />
          <span><b>{busy === "mission" ? "Starting…" : "10-minute mission"}</b><small>Recommended: due revision, weak topics and new questions</small></span>
          <i aria-hidden="true">→</i>
        </button>
      )}
      {(tab === "All" || tab === "Special") && <WeakTopics busy={!!busy} onPractise={(topic) => create(topic, [topic], 10, "tutor")} />}
      {TABS.filter((t) => t !== "All" && (tab === "All" || tab === t)).map((t) => (
        <div key={t}>
          <h2 className="pp-cat">{t === "Exams" ? "Exams & Challenges" : `${t} Practice`}</h2>
          <div className="pp-acts">{groups[t as keyof typeof groups].map(tile)}</div>
        </div>
      ))}
      {tab === "All" && recent.length > 0 && (
        <div>
          <h2 className="pp-cat">Recent</h2>
          <SessionList rows={recent} />
        </div>
      )}
    </div>
  );
}

export default function Page() {
  return <Shell><Explore /></Shell>;
}
