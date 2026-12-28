"use client";
import { useEffect, useState } from "react";
import Skeleton from "@/ui/Skeleton";
import { useMe } from "@/shell/Shell";
import { rpc } from "@/lib/supabase";
import { useBank } from "@/lib/useBank";
import type { Analytics } from "@/lib/analytics";
import type { Insights } from "@/lib/insights";
import Overview, { type Level } from "./Overview";
import Analysis, { type Due } from "./Analysis";
import { Ico } from "./parts";

export default function BrightProgress() {
  const me = useMe();
  const bank = useBank();
  const [tab, setTab] = useState<"overview" | "analysis">("overview");
  const [data, setData] = useState<Analytics | null>(null);
  const [levels, setLevels] = useState<Level[]>([]);
  const [insights, setInsights] = useState<Insights | null>(null);
  const [revision, setRevision] = useState<Due[]>([]);
  const [skipped, setSkipped] = useState<number | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    // The tab is in the address so coming back from a detail page returns to it.
    if (new URLSearchParams(location.search).get("tab") === "analysis") setTab("analysis");
    rpc<Analytics>("my_analytics").then(setData, (e) => setError(e.message));
    rpc<Level[]>("my_difficulty_stats").then(setLevels, () => {});
    rpc<Insights>("my_insights").then(setInsights, () => {});
    rpc<Due[]>("my_revision").then(setRevision, () => {});
    rpc<number>("my_skipped").then(setSkipped, () => {});
  }, []);

  const pick = (t: typeof tab) => { setTab(t); history.replaceState(history.state, "", t === "analysis" ? "/progress?tab=analysis" : "/progress"); };
  const failed = error || bank.error;

  return (
    <div className="pg">
      <header className="pg-hero">
        <h1>{tab === "overview" ? "Progress" : "Analysis"}</h1>
        <p>{tab === "overview" ? "See how far you’ve come!" : "Understand. Improve. Excel."}</p>
        <img key={tab} src={`/progress/hero-${tab}.webp`} alt="" aria-hidden="true" />
      </header>
      <div className="pg-tabs" role="tablist" aria-label="Progress views">
        {(["overview", "analysis"] as const).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => pick(t)}><Ico name={t === "overview" ? "chart" : "pie"} />{t === "overview" ? "Overview" : "Analysis"}</button>
        ))}
      </div>
      {failed && <p className="error" role="alert">{failed}</p>}
      {!data || !bank.data ? !failed && <Skeleton /> : tab === "overview"
        ? <Overview data={data} tree={bank.data.tree} counts={bank.data.counts} levels={levels} insights={insights} />
        : <Analysis data={data} tree={bank.data.tree} counts={bank.data.counts} revision={revision} skipped={skipped} me={me} />}
    </div>
  );
}
