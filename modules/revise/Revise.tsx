"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Shell from "@/shell/Shell";
import { rpc } from "@/lib/supabase";
import { stat } from "@/lib/stats";
import { subjectTopics, useBank } from "@/lib/useBank";

function Revise() {
  const router = useRouter();
  const { data, error } = useBank();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState("");

  if (!data) return error ? <p className="error">{error}</p> : <p className="muted">Loading…</p>;
  const all = data.tree.flatMap(subjectTopics);
  const s = stat(data.counts, all);
  const weak = data.tree
    .flatMap((su) => su.chapters.flatMap((c) => c.topics.map((t) => ({ ...t, where: `${su.name} · ${c.name}`, ...stat(data.counts, [t.id]) }))))
    .filter((t) => t.incorrect > 0)
    .sort((a, b) => a.accuracy! - b.accuracy!)
    .slice(0, 8);

  async function start(topics: string[], filter: "incorrect" | "bookmarked") {
    setBusy(true);
    setFailed("");
    try {
      const id = await rpc<string>("create_session", { p_topics: topics, p_filter: filter, p_difficulty: ["easy", "medium", "hard"], p_count: 20, p_mode: "tutor" });
      router.push(`/session?id=${id}`);
    } catch (e) {
      setFailed((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <>
      <h1 className="text-2xl font-bold">Revise</h1>
      {failed && <p className="error" role="alert">{failed}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {([["Mistakes", s.incorrect, "incorrect", "Questions you last got wrong."], ["Bookmarks", s.bookmarked, "bookmarked", "Questions you saved."]] as const).map(([title, n, filter, note]) => (
          <section key={filter} className="card space-y-2">
            <h2 className="font-semibold">{title}</h2>
            <div className="text-3xl font-bold">{n}</div>
            <p className="muted">{note}</p>
            <button className="btn btn-primary w-full" disabled={busy || !n} onClick={() => start(all, filter)}>Practise {title.toLowerCase()}</button>
          </section>
        ))}
      </div>
      <section className="card space-y-2">
        <h2 className="font-semibold">Weakest topics</h2>
        {!weak.length && <p className="muted">Nothing here yet. Topics appear after you get a question wrong.</p>}
        {weak.map((t) => (
          <div key={t.id} className="flex items-center gap-3">
            <div className="flex-1">{t.name}<div className="muted">{t.where} · {t.accuracy}% correct</div></div>
            <button className="btn" disabled={busy} onClick={() => start([t.id], "incorrect")}>Practise</button>
          </div>
        ))}
      </section>
    </>
  );
}

export default function Page() {
  return <Shell><Revise /></Shell>;
}
