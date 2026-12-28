"use client";
import Link from "next/link";
import { useState } from "react";

const ICONS = {
  calendar: "M4 6h16v15H4zM4 10h16M8 3v5M16 3v5", books: "M4 5h5v14H4zM10 5h5v14h-5zM16 6l4-1 1 14-4 .5z", chart: "M5 20v-7M12 20V4M19 20v-10", pie: "M12 3a9 9 0 1 0 9 9h-9zM15 3.5A9 9 0 0 1 20.5 9H15z",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2", star: "m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z", warn: "M12 4 2.5 20h19zM12 10v4M12 17v.5",
  map: "M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14", flame: "M12 3c1 4 6 5 6 11a6 6 0 0 1-12 0c0-3 2-4 2-6 2 1 2 2 2 3 2-2 3-5 2-8z", target: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
} as const;
export type IconName = keyof typeof ICONS;

export const Ico = ({ name, size = 20 }: { name: IconName; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[name]} /></svg>
);

export const Art = ({ src, className }: { src: string; className: string }) => <img src={src} alt="" aria-hidden="true" className={`pg-art ${className}`} />;

export function Card({ title, icon, more, href, className = "", id, children }: { title?: string; icon?: IconName; more?: string; href?: string; className?: string; id?: string; children: React.ReactNode }) {
  return (
    <section id={id} className={`pg-card ${className}`} aria-label={title}>
      {title && (
        <div className="pg-head">
          <h2>{icon && <span className="pg-ico"><Ico name={icon} /></span>}{title}</h2>
          {href && <Link href={href} className="pg-more">{more ?? "See all"} ›</Link>}
        </div>
      )}
      {children}
    </section>
  );
}

export function Ring({ value, label, size = 104 }: { value: number | null; label: string; size?: number }) {
  return (
    <div className="pg-ring" style={{ width: size, height: size }} role="img" aria-label={`${label}: ${value === null ? "no answers yet" : value + "%"}`}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <defs><linearGradient id="pgRing" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2f7bff" /><stop offset="1" stopColor="#7a3cf0" /></linearGradient></defs>
        <circle cx="50" cy="50" r="42" fill="none" stroke="var(--pg-track)" strokeWidth="11" />
        {!!value && <circle className="pg-arc" cx="50" cy="50" r="42" fill="none" stroke="url(#pgRing)" strokeWidth="11" strokeLinecap="round" pathLength="100" strokeDasharray={`${value} 100`} transform="rotate(-90 50 50)" />}
      </svg>
      <span><b>{value === null ? "–" : `${value}%`}</b><small>{label}</small></span>
    </div>
  );
}

export const Bar = ({ value, label }: { value: number; label: string }) => (
  <span className="pg-bar" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)}><i style={{ width: `${value}%` }} /></span>
);

export function Segments<T extends string | number>({ options, value, onChange, label }: { options: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className="pg-seg" role="group" aria-label={label}>
      {options.map(([v, text]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>)}
    </div>
  );
}

export type Point = { label: string; value: number | null; n: number; detail: string };

/** Accuracy over time. Bars show accuracy, the line version joins the same numbers; tap one for the detail. */
export function Trend({ points, kind }: { points: Point[]; kind: "bars" | "line" }) {
  const [picked, setPicked] = useState(-1);
  const last = points.map((p) => p.value !== null).lastIndexOf(true);
  const on = picked >= 0 && picked < points.length ? picked : last;
  const x = (i: number) => ((i + 0.5) * 100) / points.length;
  const known = points.flatMap((p, i) => (p.value === null ? [] : [[x(i), 100 - p.value] as const]));
  const path = known.map(([a, b], i) => `${i ? "L" : "M"}${a} ${b}`).join(" ");
  return (
    <>
      <div className={`pg-trend pg-${kind}`}>
        {kind === "line" && known.length > 1 && (
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path d={`${path} L${known.at(-1)![0]} 100 L${known[0][0]} 100 Z`} fill="var(--pg-fill)" />
            <path d={path} fill="none" stroke="var(--pg-violet)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
          </svg>
        )}
        {points.map((p, i) => (
          <button key={p.label} type="button" aria-pressed={i === on} aria-label={`${p.label}: ${p.detail}`} onClick={() => setPicked(i)}>
            <span className="pg-plot">
              {p.value !== null && (kind === "bars"
                ? <i className="pg-col" style={{ height: `${Math.max(p.value, 3)}%` }} />
                : <i className="pg-dot" style={{ bottom: `${p.value}%` }} />)}
              {i === on && p.value !== null && <em style={{ bottom: `${p.value}%` }}>{p.value}%</em>}
            </span>
            <small>{p.label}</small>
          </button>
        ))}
      </div>
      <p className="pg-note" aria-live="polite">{on >= 0 ? `${points[on].label}: ${points[on].detail}` : "No answers in this period yet."}</p>
    </>
  );
}
