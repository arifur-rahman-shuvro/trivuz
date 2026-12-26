export type Count = { topic_id: string; difficulty: string; board?: string | null; year?: number | null; total: number; unused: number; incorrect: number; bookmarked: number };
export type Stat = { total: number; attempted: number; incorrect: number; bookmarked: number; accuracy: number | null };

/** Adds up the latest result per question for a set of topics. */
export function stat(counts: Count[], topicIds: string[]): Stat {
  const ids = new Set(topicIds);
  let total = 0, unused = 0, incorrect = 0, bookmarked = 0;
  for (const c of counts) {
    if (!ids.has(c.topic_id)) continue;
    total += c.total; unused += c.unused; incorrect += c.incorrect; bookmarked += c.bookmarked;
  }
  const attempted = total - unused;
  return { total, attempted, incorrect, bookmarked, accuracy: attempted ? Math.round((100 * (attempted - incorrect)) / attempted) : null };
}

/** Below this many answered questions a percentage says too little to judge a topic. */
export const ENOUGH = 5;
export type Standing = "Not started" | "Too early to say" | "Needs work" | "Building" | "Strong";

/**
 * How well a topic is known, kept cautious: the low end of a 95% range (Wilson) for the true accuracy,
 * so 5 of 5 is not yet rated the same as 50 of 50.
 */
export function standing(s: Pick<Stat, "attempted" | "incorrect">): Standing {
  const n = s.attempted;
  if (!n) return "Not started";
  if (n < ENOUGH) return "Too early to say";
  const p = (n - s.incorrect) / n, z2 = 1.96 * 1.96;
  const low = (p + z2 / (2 * n) - 1.96 * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / (1 + z2 / n);
  return p < 0.5 ? "Needs work" : low >= 0.6 ? "Strong" : "Building";
}
