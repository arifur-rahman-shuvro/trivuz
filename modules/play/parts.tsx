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
  camera: "M4 8h3.5L9 5.5h6L16.500 8H20v11H4zM12 10a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4z",
  eye: "M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z",
  chevron: "M9 5l7 7-7 7",
  lock: "M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3",
  send: "M21 3 10 14M21 3l-7 18-4-7-7-4z",
  save: "M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6",
  download: "M12 4v11M7 11l5 5 5-5M5 20h14",
  logout: "M10 4H5v16h5M14 8l4 4-4 4M9 12h9",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500 19 19M5 19l1.500-1.500M17.500 6.500 19 5",
  moon: "M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z",
  phone: "M7 3h10v18H7zM11 18h2",
  palette: "M12 3a9 9 0 1 0 0 18c1.500 0 2-1 1.500-2.200-.5-1.300.3-2.300 1.700-2.300H18a3 3 0 0 0 3-3C21 7.500 17 3 12 3zM7.500 11h.01M10 7.500h.01M14.500 7.500h.01",
  shield: "M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM8.500 12l2.500 2.500 4.500-5",
  gear: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2",
  id: "M4 5h16v14H4zM8 9v6M12 9h1.500a3 3 0 0 1 0 6H12z",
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
