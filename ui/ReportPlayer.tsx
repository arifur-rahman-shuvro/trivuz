"use client";
import Icon from "./Icon";
import { useState } from "react";
import { rpc } from "@/lib/supabase";

const REASONS = [["name", "Rude or offensive name"], ["picture", "Unsuitable picture"], ["cheating", "Cheating"], ["other", "Something else"]] as const;

/** A small flag button that sends a report about another player to the moderators. */
export default function ReportPlayer({ id, name }: { id: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState("");
  async function send(reason: string) {
    try {
      await rpc("report_player", { p_target: id, p_reason: reason });
      setState("Sent. A moderator will look at it.");
    } catch (e) {
      setState((e as Error).message);
    }
  }
  return (
    <>
      <button type="button" className="muted min-h-11 min-w-8" aria-label={`Report ${name}`} onClick={() => { setState(""); setOpen(true); }}><Icon name="flag" /></button>
      {open && (
        <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/50 p-3" onClick={() => setOpen(false)} onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-label={`Report ${name}`} className="card w-full max-w-sm space-y-2 text-left font-normal" onClick={(e) => e.stopPropagation()}>
            <h2 className="font-semibold break-words">Report {name}</h2>
            {state ? <p role="status">{state}</p> : REASONS.map(([v, l], i) => <button key={v} type="button" autoFocus={i === 0} className="btn w-full" onClick={() => send(v)}>{l}</button>)}
            <button type="button" autoFocus={!!state} className="btn w-full" onClick={() => setOpen(false)}>Close</button>
          </div>
        </div>
      )}
    </>
  );
}
