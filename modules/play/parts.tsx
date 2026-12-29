/* eslint-disable @next/next/no-img-element */
import type { ReactNode } from "react";

const NET = [[8, 40], [34, 12], [62, 46], [96, 8], [112, 56], [70, 84], [24, 78], [140, 30]] as const;
const LINKS = [[0, 1], [1, 2], [2, 0], [1, 3], [3, 4], [4, 2], [4, 5], [5, 2], [5, 6], [6, 0], [3, 7], [7, 4]] as const;

/** Title, tagline and picture at the top of an illustrated page. */
export function Hero({ title, text, art, folder = "play", wide, children }: { title: string; text: string; art: string; folder?: string; wide?: boolean; children?: ReactNode }) {
  return (
    <header className={`tp-hero pl-hero ${wide ? "pl-wide" : ""}`}>
      <svg className="pl-net" viewBox="0 0 150 92" aria-hidden="true">
        {LINKS.map(([a, b]) => <line key={`${a}-${b}`} x1={NET[a][0]} y1={NET[a][1]} x2={NET[b][0]} y2={NET[b][1]} />)}
        {NET.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="3" />)}
      </svg>
      <div>
        <h1>{title}</h1>
        <p>{text}</p>
        <span className="tp-swoosh" aria-hidden="true" />
      </div>
      <span className="pl-pic">
        <img src={`/${folder}/${art}.webp`} alt="" />
        {children}
      </span>
    </header>
  );
}

export const Glyph = ({ d, size = 18 }: { d: string; size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
export const PATHS = {
  arrow: "M4 12h15M13 6l6 6-6 6",
  play: "M8 5l11 7-11 7z",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2",
  info: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v6M12 7.5v.5",
  people: "M9 4.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM2.5 20c.6-4 3-6 6.500-6s5.900 2 6.500 6M16 5a3.3 3.3 0 0 1 0 6M18 14.500c2 .8 3.200 2.600 3.500 5.500",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  check: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12.500l3 3 5-6",
  bell: "M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20.500h4",
};

export function Retry({ error, retry }: { error: string; retry: () => void }) {
  return (
    <div className="tp-card space-y-2" role="alert">
      <p className="error">{error}</p>
      <button type="button" className="tp-cta" onClick={retry}>Try again</button>
    </div>
  );
}
