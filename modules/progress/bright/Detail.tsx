"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Skeleton from "@/ui/Skeleton";
import Shell from "@/shell/Shell";
import { rpc } from "@/lib/supabase";
import { useBank, subjectTopics } from "@/lib/useBank";
import { chapterLabel } from "@/lib/curriculum";
import { boardTopics, breakdown } from "@/lib/progress";
import { stat, standing, type Stat } from "@/lib/stats";
import type { Analytics } from "@/lib/analytics";
import { Bar, Card } from "./parts";
import { Rows } from "./Analysis";
import { VIEWS, type View } from "./views";

function Meter({ label, s }: { label: string; s: Stat }) {
  const tone = standing(s);
  return (
    <div className="pg-row">
      <span><span>{s.total > 0 && s.attempted === s.total && "✓ "}{label}</span><small>{s.attempted}/{s.total} done</small></span>
      <Bar value={s.total ? (100 * s.attempted) / s.total : 0} label={`${label} completion`} />
      {s.attempted > 0 && <span><small>{s.attempted - s.incorrect} of {s.attempted} right ({s.accuracy}%)</small><em className="pg-pill" data-t={tone}>{tone}</em></span>}
    </div>
  );
}

function Body({ view }: { view: View }) {
  const bank = useBank();
  const [data, setData] = useState<Analytics | null>(null);
  const [error, setError] = useState("");
  const [find, setFind] = useState("");
  useEffect(() => { rpc<Analytics>("my_analytics").then(setData, (e) => setError(e.message)); }, []);
  const [title, art] = VIEWS[view];
  const failed = error || bank.error;
  const match = (name: string) => name.toLowerCase().includes(find.trim().toLowerCase());

  let body: React.ReactNode = !failed && <Skeleton />;
  if (bank.data && data) {
    const { tree, counts } = bank.data;
    const b = breakdown(data.rows, tree);
    if (view === "subjects") body = tree.map((su) => (
      <Card key={su.id}>
        <Meter label={`${su.level} · ${su.name}`} s={stat(counts, subjectTopics(su))} />
        <details className="pg-how"><summary>Chapters and topics</summary>
          {su.chapters.map((c) => (
            <div key={c.id}>
              <Meter label={chapterLabel(c)} s={stat(counts, c.topics.map((t) => t.id))} />
              <div className="pg-indent">{c.topics.map((t) => <Meter key={t.id} label={t.name} s={stat(counts, [t.id])} />)}</div>
            </div>
          ))}
        </details>
      </Card>
    ));
    else if (view === "boards") {
      const list = boardTopics(counts, tree).filter((t) => match(t.name));
      body = <Card><ul className="pg-list">{list.map((t) => <li key={t.id}><span>{t.name}<small>{t.subject}{t.years.length > 0 && ` · ${t.years.join(", ")}`}</small></span><b>{t.total}</b></li>)}</ul>{!list.length && <p className="pg-sub">No board questions found.</p>}</Card>;
    } else {
      const rows = { chapters: b.byChapter, topics: b.byTopic, difficulty: b.byDifficulty, strong: b.strong, weak: b.weak }[view];
      body = <Card><Rows rows={rows.filter((r) => match(r.name))} /></Card>;
    }
  }

  return (
    <div className="pg">
      <Link href={view === "subjects" ? "/progress" : "/progress?tab=analysis"} className="pg-back">‹ Back</Link>
      <header className="pg-hero"><h1>{title}</h1><img src={`/progress/${art}.webp`} alt="" aria-hidden="true" /></header>
      {view !== "subjects" && view !== "difficulty" && <input type="search" className="pg-search" placeholder="Search" aria-label={`Search ${title}`} value={find} onChange={(e) => setFind(e.target.value)} />}
      {failed && <p className="error" role="alert">{failed}</p>}
      <div className="pg-cols">{body}</div>
    </div>
  );
}

export default function Detail({ view }: { view: View }) {
  return <Shell><Body view={view} /></Shell>;
}
