"use client";
import { useEffect, useRef, useState } from "react";
import NetworkMark from "./NetworkMark";
import { startEngine } from "./engine";
import type { Tier } from "@/lib/network";

/** The living 3D network. Falls back to the still mark when motion is reduced or WebGL is missing. */
export function NetworkScene({ lift, tier, freeze, still, onTier }: { lift?: number; tier?: Tier; freeze?: number; still?: boolean; onTier?: (t: Tier) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);
  const [restart, setRestart] = useState(0);
  const report = useRef(onTier);
  report.current = onTier;

  useEffect(() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    if (still || calm.matches || !box.current) return;
    const canvas = document.createElement("canvas");
    canvas.className = "tv-canvas";
    box.current.appendChild(canvas);
    let again: (() => void) | undefined;
    const engine = startEngine(canvas, {
      lift, tier, freeze,
      onTier: (t) => report.current?.(t),
      onLost: () => {
        setLive(false);
        again = () => setRestart((n) => n + 1);
        canvas.addEventListener("webglcontextrestored", again);
      },
    });
    setLive(!!engine);
    if (engine) report.current?.(engine.tier);
    const changed = () => setRestart((n) => n + 1);
    calm.addEventListener("change", changed);
    return () => {
      calm.removeEventListener("change", changed);
      if (again) canvas.removeEventListener("webglcontextrestored", again);
      engine?.stop();
      canvas.remove();
      setLive(false);
    };
  }, [lift, tier, freeze, still, restart]);

  return (
    <div ref={box} className="tv-scene" data-live={live ? "1" : undefined} aria-hidden="true">
      <div className="tv-fallback" style={{ top: `${(1 - (lift ?? .5)) * 100}%` }}><NetworkMark /></div>
    </div>
  );
}

/** For a panel or a card: the same mark, small, animated by CSS alone. */
export function CompactLoader({ label = "Loading", size = 72 }: { label?: string; size?: number }) {
  return (
    <div role="status" className="tv-compact">
      <span style={{ width: size }} className="tv-sway"><NetworkMark detail="small" /></span>
      <span className="sr-only">{label}…</span>
    </div>
  );
}

/** Between screens. Stays invisible for a moment, so quick loads do not flash anything. */
export function TransitionLoader({ label = "Loading" }: { label?: string }) {
  return <div className="tv-transition"><CompactLoader label={label} size={96} /></div>;
}
