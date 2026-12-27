// The Trivuz mark as a 3D knowledge network: node positions, connections and morph states.
// Pure maths, shared by the WebGL renderer, the SVG fallback and the tests.
export type Vec = [number, number, number];
export type Node = { p: Vec; tier: 0 | 1 | 2 | 3; side?: 0 | 1 | 2; t?: number; seed: number; born: number };
export type Edge = { a: number; b: number; tier: 0 | 1 | 2 | 3; group: -1 | 0 | 1 | 2; born: number; dist: number };
export type Network = { nodes: Node[]; edges: Edge[]; adjacent: number[][]; states: Float32Array[]; maxDist: number };

// Traced from the supplied mark (1536px artwork), so the resting network is the logo itself.
const px = (x: number, y: number, z = 0): Vec => [(x - 771) / 594, (737 - y) / 594, z];
/** Apex, lower left, lower right. */
export const CORNERS: Vec[] = [px(768, 275), px(178, 1198), px(1365, 1198)];
const CENTRE: Vec = [(CORNERS[0][0] + CORNERS[1][0] + CORNERS[2][0]) / 3, (CORNERS[0][1] + CORNERS[1][1] + CORNERS[2][1]) / 3, 0];

// Positions along each side: apex to left, apex to right, left to right.
const SIDES: [number, number, number[]][] = [
  [0, 1, [.151, .324, .46, .574, .814]],
  [0, 2, [.163, .332, .443, .566, .805]],
  [1, 2, [.244, .482, .741]],
];
const HUBS = [[600, 765], [903, 634], [882, 895], [475, 1090], [1080, 998], [763, 528], [683, 468], [768, 385]];
const INNER = [[735, 360], [803, 367], [848, 482], [901, 555], [662, 595], [572, 642], [546, 721], [737, 710], [845, 705], [682, 768], [477, 810], [514, 861], [552, 870], [419, 962], [519, 960], [641, 875], [639, 946], [741, 968], [764, 841], [749, 906], [850, 787], [818, 1012], [712, 1055], [979, 1051], [952, 987], [1045, 764], [1062, 831], [945, 776], [1115, 914], [1200, 983], [1225, 1098], [1053, 1097], [1003, 1148], [903, 1186], [747, 1172], [651, 1085], [560, 1025], [406, 1067], [297, 1093], [359, 1143], [472, 1161], [617, 1164], [763, 1122], [1150, 1146], [1183, 1191]];
export const STATES = ["rest", "contracted", "expanded", "swirl", "drift", "layered", "lattice", "converged"] as const;

export function random(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Weights of the three corners for a point; all are positive inside the triangle. */
export function barycentric(x: number, y: number): Vec {
  const [a, b, c] = CORNERS;
  const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
  const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d;
  const v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d;
  return [u, v, 1 - u - v];
}
const fromWeights = (w: Vec, i: 0 | 1) => w[0] * CORNERS[0][i] + w[1] * CORNERS[1][i] + w[2] * CORNERS[2][i];

/** Keeps an inner node inside the sides, which is what keeps the silhouette a triangle. */
export function inside(x: number, y: number, margin = .012): [number, number] {
  const w = barycentric(x, y), low = Math.min(...w);
  if (low >= margin) return [x, y];
  const k = (1 / 3 - margin) / (1 / 3 - low);
  return [CENTRE[0] + (x - CENTRE[0]) * k, CENTRE[1] + (y - CENTRE[1]) * k];
}

function morph(n: Node, state: number): Vec {
  const [x, y, z] = n.p;
  if (n.side !== undefined) {
    // Side nodes may only slide along their side.
    const [i, j] = SIDES[n.side], t = n.t! + Math.sin(n.seed * 40 + state * 2.3) * (state ? .035 : 0);
    return [CORNERS[i][0] + (CORNERS[j][0] - CORNERS[i][0]) * t, CORNERS[i][1] + (CORNERS[j][1] - CORNERS[i][1]) * t, 0];
  }
  if (n.tier === 0) return n.p;
  const dx = x - CENTRE[0], dy = y - CENTRE[1];
  let q: Vec = [x, y, z];
  if (state === 1) q = [CENTRE[0] + dx * .72, CENTRE[1] + dy * .72, z * 1.5];
  if (state === 2) q = [CENTRE[0] + dx * 1.18, CENTRE[1] + dy * 1.18, z * .7];
  if (state === 3) { const a = .7 * Math.max(0, 1 - Math.hypot(dx, dy)); q = [CENTRE[0] + dx * Math.cos(a) - dy * Math.sin(a), CENTRE[1] + dx * Math.sin(a) + dy * Math.cos(a), z + .12 * Math.sin(n.seed * 9)]; }
  if (state === 4) { const c = CORNERS[2], w = .3 * n.seed; q = [x + (c[0] - x) * w, y + (c[1] - y) * w, z]; }
  if (state === 5) q = [x, y, [-.55, 0, .42][Math.floor(n.seed * 3)]];
  if (state === 6) {
    const w = barycentric(x, y), g = 8, a = Math.round(w[0] * g), b = Math.min(g - a, Math.round(w[1] * g));
    const s: Vec = [a / g, b / g, (g - a - b) / g];
    q = [fromWeights(s, 0), fromWeights(s, 1), z * .25];
  }
  if (state === 7) {
    // Three regions gather round their own corner: learn, discover, challenge.
    const w = barycentric(x, y), k = w.indexOf(Math.max(...w));
    const hx = CENTRE[0] + (CORNERS[k][0] - CENTRE[0]) * .46, hy = CENTRE[1] + (CORNERS[k][1] - CENTRE[1]) * .46;
    q = [x + (hx - x) * .34, y + (hy - y) * .34, z * 1.3];
  }
  const [ix, iy] = inside(q[0], q[1]);
  return [ix, iy, q[2]];
}

/** `micro` adds small tertiary nodes and `back` a second layer behind the face, both for depth. */
export function buildNetwork(micro = 90, back = 12, seed = 7): Network {
  const rnd = random(seed), nodes: Node[] = [];
  const add = (p: Vec, tier: Node["tier"], born: number, extra: Partial<Node> = {}) => nodes.push({ p, tier, born, seed: rnd(), ...extra }) - 1;
  CORNERS.forEach((p) => add(p, 0, 0));
  SIDES.forEach(([i, j, ts], side) => ts.forEach((t) => add([CORNERS[i][0] + (CORNERS[j][0] - CORNERS[i][0]) * t, CORNERS[i][1] + (CORNERS[j][1] - CORNERS[i][1]) * t, 0], 2, .25 + Math.min(t, 1 - t) * .9, { side: side as 0 | 1 | 2, t })));
  const hubs = HUBS.map(([x, y]) => add(px(x, y, .1 + rnd() * .22), 1, .5 + rnd() * .35));
  INNER.forEach(([x, y]) => add(px(x, y, (rnd() - .5) * .5), 2, .65 + rnd() * .6));
  const spread = (): [number, number] => { const r = Math.sqrt(rnd()), s = rnd(); return inside(fromWeights([1 - r, r * (1 - s), r * s], 0), fromWeights([1 - r, r * (1 - s), r * s], 1), .03); };
  const rear = Array.from({ length: back }, () => { const [x, y] = spread(); return add([x, y, -.4 - rnd() * .25], 2, .8 + rnd() * .6); });
  for (let i = 0; i < micro; i++) { const [x, y] = spread(); add([x, y, (rnd() - .5) * .7], 3, 1.1 + rnd() * 1.1); }

  // A fourth point far behind the face turns the flat mark into a solid: the depth you see as the camera moves.
  const keel = add([CENTRE[0] + .05, CENTRE[1] + .06, -1.05], 1, .9);
  const edges: Edge[] = [], seen = new Set<number>();
  const link = (a: number, b: number, tier: Edge["tier"], group: Edge["group"] = -1) => {
    const key = Math.min(a, b) * 4096 + Math.max(a, b);
    if (a === b || seen.has(key)) return;
    seen.add(key);
    edges.push({ a, b, tier, group, born: Math.max(nodes[a].born, nodes[b].born) - .1, dist: 0 });
  };
  SIDES.forEach(([i, j], side) => {
    const chain = [i, ...nodes.map((n, k) => ({ n, k })).filter((x) => x.n.side === side).map((x) => x.k), j];
    chain.forEach((k, at) => at && link(chain[at - 1], k, 0));
    link(i, j, 0);
  });
  const near = (from: number, count: number, among = (n: Node) => n.tier < 3) => nodes
    .map((n, k) => ({ k, d: Math.hypot(n.p[0] - nodes[from].p[0], n.p[1] - nodes[from].p[1], (n.p[2] - nodes[from].p[2]) * .5), ok: k !== from && among(n) }))
    .filter((x) => x.ok).sort((a, b) => a.d - b.d).slice(0, count).map((x) => x.k);
  hubs.forEach((h) => { near(h, 11).forEach((k) => link(h, k, 1)); [...near(h, 3, (n) => n.tier === 1)].forEach((k) => link(h, k, 1)); });
  [0, 1, 2].forEach((c) => near(c, 7).forEach((k) => link(c, k, 1)));
  nodes.forEach((n, i) => { if (n.tier === 2) near(i, 4).forEach((k) => link(i, k, 2)); });
  [0, 1, 2].forEach((c) => link(c, keel, 1));
  rear.forEach((r) => link(keel, r, 2));
  rear.forEach((r, i) => [0, 1, 2].forEach((c) => (i + c) % 3 === 0 && link(c, r, 2)));
  // Three spare sets of long connections; morph states fade between them.
  for (let g = 0; g < 3; g++) for (let i = 0; i < 46; i++) {
    const a = 3 + Math.floor(rnd() * (13 + HUBS.length + INNER.length - 3)), options = near(a, 14).slice(5);
    link(a, options[Math.floor(rnd() * options.length)], 2, g as 0 | 1 | 2);
  }
  // Each small node joins a larger one too, so no cluster floats on its own.
  nodes.forEach((n, i) => { if (n.tier === 3) [...near(i, 1), ...near(i, 2, (m) => m !== n)].forEach((k) => link(i, k, 3)); });
  edges.sort((a, b) => a.tier - b.tier);

  const adjacent: number[][] = nodes.map(() => []);
  edges.forEach((e, i) => { adjacent[e.a].push(i); adjacent[e.b].push(i); });
  // Steps from the nearest corner, so a wave can start at all three and meet in the middle.
  const steps = nodes.map((_, i) => (i < 3 ? 0 : Infinity)), queue = [0, 1, 2];
  for (let q = 0; q < queue.length; q++) for (const e of adjacent[queue[q]]) {
    const to = edges[e].a === queue[q] ? edges[e].b : edges[e].a;
    if (steps[to] > steps[queue[q]] + 1) { steps[to] = steps[queue[q]] + 1; queue.push(to); }
  }
  let maxDist = 1;
  for (const e of edges) { e.dist = Math.min(steps[e.a], steps[e.b]) + .5; if (Number.isFinite(e.dist)) maxDist = Math.max(maxDist, e.dist); }

  const states = STATES.map((_, s) => Float32Array.from(nodes.flatMap((n) => morph(n, s))));
  return { nodes, edges, adjacent, states, maxDist };
}

export const HOLD = 3.4, INTRO = 2.6;
/** Which two states to blend at time `t`. Every third one is the resting mark, so the logo keeps returning. */
export function phase(t: number): { from: number; to: number; k: number } {
  const at = (i: number) => (i % 3 === 0 ? 0 : 1 + Math.floor(random(i * 977 + 13)() * (STATES.length - 1)));
  const u = Math.max(0, t - INTRO) / HOLD, i = Math.floor(u), f = Math.min(1, (u - i) / .72);
  return { from: at(i), to: at(i + 1), k: f * f * f * (f * (f * 6 - 15) + 10) };
}

export type Tier = 0 | 1 | 2;
/** Low, balanced, high. */
export const QUALITY = [
  { maxTier: 2, particles: 40, pulses: 6, dpr: 1 },
  { maxTier: 2, particles: 110, pulses: 12, dpr: 1.5 },
  { maxTier: 3, particles: 240, pulses: 22, dpr: 2 },
] as const;
export function startTier(cores = 4, memory = 4, width = 400, saveData = false): Tier {
  if (saveData || cores <= 4 && memory <= 2) return 0;
  return width >= 900 && cores >= 8 && memory >= 8 ? 2 : 1;
}
/** Steps down when measured frames are slow. It never climbs back, so quality cannot flicker. */
export const nextTier = (tier: Tier, frameMs: number): Tier => (frameMs > 24 && tier > 0 ? ((tier - 1) as Tier) : tier);
