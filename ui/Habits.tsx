"use client";
import { useEffect, useState } from "react";
import { rpc } from "@/lib/supabase";
import type { Insights } from "@/lib/insights";

const SURE = [["sure", "Sure"], ["unsure", "Unsure"], ["guess", "Guess"]] as const;
const WHY = [["unknown", "Did not know"], ["misread", "Misread"], ["calculation", "Calculation"], ["forgot", "Forgot"]] as const;

/** How well confidence matches results, why mistakes happen and where time goes. */
export default function Habits() {
  const [d, setD] = useState<Insights | null>(null);
  useEffect(() => { rpc<Insights>("my_insights").then(setD, () => {}); }, []);
  if (!d) return null;
  // Percentages from a handful of answers would mislead.
  const sure = SURE.filter(([k]) => (d.confidence[k]?.total ?? 0) >= 5);
  const why = WHY.filter(([k]) => d.reasons[k]);
  return (
    <>
      {sure.length > 0 && (
        <section className="card">
          <h2 className="font-semibold">How sure you felt</h2>
          {sure.map(([k, l]) => <div key={k} className="flex justify-between gap-3 py-1"><span>{l}</span><span className="muted">{Math.round((100 * d.confidence[k]!.correct) / d.confidence[k]!.total)}% right of {d.confidence[k]!.total}</span></div>)}
        </section>
      )}
      {why.length > 0 && (
        <section className="card">
          <h2 className="font-semibold">Why answers went wrong</h2>
          {why.map(([k, l]) => <div key={k} className="flex justify-between gap-3 py-1"><span>{l}</span><span className="muted">{d.reasons[k]}</span></div>)}
        </section>
      )}
      {d.pace.length > 0 && (
        <section className="card">
          <h2 className="font-semibold">Time per question</h2>
          {d.pace.map((p) => <div key={p.subject} className="flex justify-between gap-3 py-1"><span>{p.subject}</span><span className={p.seconds > 60 ? "error" : "muted"}>{p.seconds}s{p.seconds > 60 && " · over 1 minute"}</span></div>)}
        </section>
      )}
    </>
  );
}
