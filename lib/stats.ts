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
