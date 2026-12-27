import { buildNetwork } from "@/lib/network";

// The resting mark as SVG: it is in the server-rendered page before any script runs,
// and stands in when motion is reduced or WebGL is missing. No state, so it costs nothing.
const net = buildNetwork(0, 0);
const xy = (i: number) => [Math.round(net.nodes[i].p[0] * 100), Math.round(-net.nodes[i].p[1] * 100)];
const path = (keep: (e: (typeof net.edges)[number]) => boolean) =>
  net.edges.filter(keep).map((e) => `M${xy(e.a)}L${xy(e.b)}`).join("");
const full = [path((e) => e.tier === 0), path((e) => e.tier === 1), path((e) => e.tier === 2 && e.group < 1)];
// The small version keeps only the sides and a few strong links, so it reads at 32px.
const hubs = net.nodes.map((n, i) => ({ n, i })).filter((x) => x.n.tier === 1).slice(0, 5).map((x) => x.i);
const small = [
  path((e) => e.tier === 0),
  hubs.map((h, k) => `M${xy(h)}L${xy(hubs[(k + 1) % hubs.length])}M${xy(h)}L${xy(k % 3)}`).join(""),
];

export default function NetworkMark({ detail = "full", className = "" }: { detail?: "full" | "small"; className?: string }) {
  const big = detail === "full";
  return (
    <svg className={`tv-mark ${className}`} viewBox="-112 -90 224 180" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round">
      {(big ? full : small).map((d, i) => <path key={i} d={d} strokeWidth={big ? [.9, .55, .35][i] : [4, 2.4][i]} opacity={big ? [1, .65, .4][i] : [1, .55][i]} />)}
      <path className="tv-run" d={(big ? full : small)[big ? 1 : 0]} pathLength={big ? 2000 : 300} strokeWidth={big ? 1.2 : 5} />
      {net.nodes.map((n, i) => (big ? true : i < 3 || hubs.includes(i)) && <circle key={i} cx={xy(i)[0]} cy={xy(i)[1]} r={big ? [3.6, 3, 1.6, 1][n.tier] : i < 3 ? 8 : 5} fill="currentColor" stroke="none" />)}
    </svg>
  );
}
