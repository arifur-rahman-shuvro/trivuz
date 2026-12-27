"use client";
import { useState } from "react";
import AdminShell from "@/shell/AdminShell";
import { BootScreen, type BootState } from "@/ui/loader/Boot";
import { CompactLoader, NetworkScene, TransitionLoader } from "@/ui/loader/TrivuzLoader";
import type { Tier } from "@/lib/network";

const MOMENTS: [string, number | undefined][] = [["Live", undefined], ["Genesis", .5], ["Formation", 1.3], ["Resting mark", 2.6], ["Wave", 3.9], ["Contracted", 9], ["Later", 22.5]];

/** Staff-only page for looking at every form of the loader. */
function LoaderPreview() {
  const [tier, setTier] = useState<Tier | undefined>(undefined);
  const [actual, setActual] = useState<Tier>();
  const [still, setStill] = useState(false);
  const [moment, setMoment] = useState(0);
  const [run, setRun] = useState(0);
  const [boot, setBoot] = useState<BootState | null>(null);
  const chip = (on: boolean) => `btn text-sm ${on ? "chip-on" : ""}`;
  return (
    <>
      <h1 className="text-2xl font-bold">Loading screen</h1>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Moment">
        {MOMENTS.map(([name], i) => <button type="button" key={name} className={chip(moment === i)} aria-pressed={moment === i} onClick={() => setMoment(i)}>{name}</button>)}
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Quality">
        {["Auto", "Low", "Balanced", "High"].map((name, i) => { const value = i ? ((i - 1) as Tier) : undefined; return <button type="button" key={name} className={chip(tier === value)} aria-pressed={tier === value} onClick={() => setTier(value)}>{name}</button>; })}
        <button type="button" className={chip(still)} aria-pressed={still} onClick={() => setStill(!still)}>Reduced motion</button>
        <button type="button" className="btn text-sm" onClick={() => setRun(run + 1)}>Restart</button>
      </div>
      <div className="relative h-[60dvh] min-h-72 overflow-hidden rounded-2xl" style={{ background: "#080f1c" }}>
        <NetworkScene key={`${run}-${moment}`} tier={tier} still={still} freeze={MOMENTS[moment][1]} onTier={setActual} />
      </div>
      <p className="muted text-sm">{still ? "Still mark" : actual === undefined ? "Still mark (no WebGL or reduced motion)" : `Quality in use: ${["Low", "Balanced", "High"][actual]}`}</p>
      <div className="flex flex-wrap gap-2">
        {(["loading", "error"] as const).map((state) => <button type="button" key={state} className="btn" onClick={() => setBoot(state)}>Full screen: {state}</button>)}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="card"><p className="eyebrow">Compact</p><CompactLoader /></div>
        <div className="card"><p className="eyebrow">Between screens</p><TransitionLoader /></div>
      </div>
      {boot && (
        <>
          <BootScreen state={boot} onRetry={() => setBoot("ready")} offlineLink={false} />
          <button type="button" className="btn fixed right-3 top-3 z-[110]" onClick={() => setBoot(null)}>Close</button>
        </>
      )}
    </>
  );
}

export default function LoaderPreviewPage() {
  return <AdminShell perm="admin"><LoaderPreview /></AdminShell>;
}
