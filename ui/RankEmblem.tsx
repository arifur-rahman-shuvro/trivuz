import type { Rank } from "@/lib/rank";

// Each rank adds to the one before: a new colour and a richer mark.
const HUE = ["#8b95a7", "#3fa77a", "#3b82c4", "#7c6cf0", "#c25bd6", "#d98a1f", "#e0574a", "#f0b429"];
const MARK = [
  "M22 34l10-7 10 7",
  "M22 30l10-7 10 7M22 39l10-7 10 7",
  "M20 24c5-2 9-1 12 2 3-3 7-4 12-2v16c-5-1-9 0-12 3-3-3-7-4-12-3zM32 26v17",
  "M32 20l3.6 7.6 8.4 1.1-6.1 5.8 1.5 8.3L32 38.800 24.600 42.800l1.500-8.3-6.1-5.8 8.4-1.1z",
  "M32 19l12 13-12 13-12-13zM20 32h24M32 19l-5 13 5 13 5-13z",
  "M19 41h26M19 41l-3-18 9 7 7-12 7 12 9-7-3 18zM23 46h18",
  "M19 41h26M19 41l-3-18 9 7 7-12 7 12 9-7-3 18zM23 46h18M32 12v-1M16 19v-1M48 19v-1",
  "M32 24a8 8 0 1 0 0 16 8 8 0 0 0 0-16M32 14v5M32 45v5M14 32h5M45 32h5M19.500 19.500l3.5 3.5M41 41l3.5 3.5M44.500 19.500 41 23M23 41l-3.500 3.5",
];

/** The shield for a rank; grey and empty before placement. */
export default function RankEmblem({ rank, size = 72, className = "" }: { rank: Rank | null; size?: number; className?: string }) {
  const level = rank?.level ?? -1;
  const colour = level < 0 ? "var(--muted)" : HUE[level];
  return (
    <svg className={`emblem ${className}`} width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={rank ? `${rank.name} emblem` : "Unranked"} style={{ color: colour }}>
      <path d="M32 3 57 13v20c0 14-10 23-25 28C17 56 7 47 7 33V13z" fill="currentColor" fillOpacity=".14" stroke="currentColor" strokeWidth="2.500" strokeLinejoin="round" />
      <path d={level < 0 ? "M26 27a6 6 0 1 1 8 5.500c-1.500.7-2 1.500-2 3.500M32 43v.5" : MARK[level]} pathLength={1} className="emblem-mark" fill="none" stroke="currentColor" strokeWidth="2.600" strokeLinecap="round" strokeLinejoin="round" />
      {!!rank?.division && [0, 1, 2].map((i) => <circle key={i} cx={24 + i * 8} cy={52} r={2.2} fill="currentColor" fillOpacity={i <= 3 - rank.division ? 1 : 0.25} />)}
    </svg>
  );
}
