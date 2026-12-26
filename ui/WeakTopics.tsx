"use client";
import { useEffect, useState } from "react";
import { rpc } from "@/lib/supabase";
import type { Insights } from "@/lib/insights";

/** Topics with at least 5 recent first tries and under half correct. Shows nothing otherwise. */
export default function WeakTopics({ busy, onPractise }: { busy: boolean; onPractise: (topic: string) => void }) {
  const [weak, setWeak] = useState<Insights["weak"]>([]);
  useEffect(() => { rpc<Insights>("my_insights").then((d) => setWeak(d.weak ?? []), () => {}); }, []);
  if (!weak.length) return null;
  return (
    <section className="card space-y-1">
      <h2 className="font-semibold">Weak topics</h2>
      {weak.map((w) => (
        <div key={w.topic_id} className="flex items-center gap-3 py-1">
          <span className="flex-1">{w.topic}<span className="muted block">{w.subject} · {w.accuracy}% right of {w.attempts} first tries</span></span>
          <button className="btn" disabled={busy} onClick={() => onPractise(w.topic_id)}>Practise</button>
        </div>
      ))}
    </section>
  );
}
