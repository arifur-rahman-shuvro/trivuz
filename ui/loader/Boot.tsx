"use client";
import { useEffect, useState } from "react";
import { NetworkScene, TransitionLoader } from "./TrivuzLoader";

export type BootState = "loading" | "ready" | "error";
const SLOW_AFTER = 7000, LEAVE = 420;
// The splash belongs to opening the app; later screens only get the small loader.
let opened = false;

/** The opening screen: full brand on first launch, gone the moment the app is ready. */
export function BootScreen({ state, error, onRetry, offlineLink = true }: { state: BootState; error?: string; onRetry?: () => void; offlineLink?: boolean }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (state !== "loading") return setSlow(false);
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER);
    return () => clearTimeout(timer);
  }, [state]);

  return (
    <div className="tv-boot" data-state={state}>
      <NetworkScene lift={.58} />
      <div className="tv-brand">
        <p className="tv-name" lang="bn">ত্রিভুজ</p>
        <p className="tv-tag">Connect · Discover · Challenge</p>
        {state === "loading" && <p className="tv-status" role="status"><span className="tv-dots" aria-hidden="true"><i /><i /><i /></span><span className={slow ? "" : "sr-only"}>{slow ? "Still loading. Check your connection." : "Loading…"}</span></p>}
        {state === "error" && (
          <div className="tv-problem" role="alert">
            <p>Could not load. Check your internet connection.</p>
            {error && <p className="tv-detail">{error}</p>}
            <button type="button" className="tv-btn tv-btn-main" onClick={onRetry}>Try again</button>
          </div>
        )}
        {offlineLink && (state === "error" || slow) && <a href="/offline" className="tv-btn">Practise offline</a>}
      </div>
    </div>
  );
}

/** Shows the right loader for a screen that is waiting for the signed-in profile. */
export default function Boot({ ready, error, children, offlineLink }: { ready: boolean; error?: string; children: () => React.ReactNode; offlineLink?: boolean }) {
  const [first] = useState(() => !opened);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (!ready) return;
    opened = true;
    const timer = setTimeout(() => setGone(true), LEAVE);
    return () => clearTimeout(timer);
  }, [ready]);

  return (
    <>
      {ready && children()}
      {first && !gone && <BootScreen state={error ? "error" : ready ? "ready" : "loading"} error={error} onRetry={() => location.reload()} offlineLink={offlineLink} />}
      {!first && !ready && (error ? <BootScreen state="error" error={error} onRetry={() => location.reload()} offlineLink={offlineLink} /> : <TransitionLoader />)}
    </>
  );
}
