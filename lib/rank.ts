// The only place rank names and thresholds live. Rank is a label over the server's match rating; XP never affects it.
export const PLACEMENTS = 5;
export const RANKS = [
  { name: "Novice", from: [0, 800, 850], about: "Beginning the competitive journey" },
  { name: "Apprentice", from: [900, 950, 1000], about: "Developing academic fundamentals" },
  { name: "Scholar", from: [1050, 1100, 1150], about: "Building consistent knowledge" },
  { name: "Achiever", from: [1200, 1250, 1300], about: "Demonstrating reliable performance" },
  { name: "Expert", from: [1350, 1400, 1450], about: "Advanced competitive understanding" },
  { name: "Master", from: [1500], about: "High-level mastery" },
  { name: "Grandmaster", from: [1650], about: "Exceptional competitive excellence" },
  { name: "Luminary", from: [1800], about: "Elite academic distinction" },
] as const;

const STEPS = RANKS.flatMap((r, level) => r.from.map((from, i) => ({
  level, from, about: r.about, division: r.from.length > 1 ? r.from.length - i : 0,
  name: r.from.length > 1 ? `${r.name} ${["III", "II", "I"][i]}` : r.name,
})));
export type Rank = (typeof STEPS)[number];

/** Null until the placement matches are played. */
export function rankOf(rating: number, games: number): Rank | null {
  return games < PLACEMENTS ? null : STEPS.findLast((s) => rating >= s.from)!;
}
export const tier = (rating: number, games: number) => rankOf(rating, games)?.name ?? "Unranked";

/** The next step, the points still needed and how far through the current step, or null at the top. */
export function nextTier(rating: number) {
  const i = STEPS.findIndex((s) => s.from > rating);
  if (i < 0) return null;
  const from = STEPS[i - 1].from || 700, to = STEPS[i].from;
  return { name: STEPS[i].name, need: to - rating, percent: Math.max(0, Math.min(100, Math.round((100 * (rating - from)) / (to - from)))) };
}
