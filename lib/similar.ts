/**
 * Near-duplicate questions: nearly the same words and mostly the same options. It only points them out; a person decides.
 * Done here rather than with pg_trgm so that Bangla vowel signs count as part of a word.
 */
export type Similar = { id: string; stem: string; stimulus?: string | null; statements?: string[] | null; options: string[] };
export type Match = { a: string; b: string; score: number };

const TEXT = 0.65, OPTIONS = 0.5;
const clean = (s: string) => s.normalize("NFC").toLowerCase().replace(/!\[[^\]]*\]\([^)]*\)/g, " ").replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();

function read(q: Similar) {
  const raw = [q.stimulus, q.stem, ...(q.statements ?? [])].join(" ");
  const text = ` ${clean(raw)} `;
  const grams = new Set<string>();
  for (let i = 0; i + 3 <= text.length; i++) grams.add(text.slice(i, i + 3));
  // Different numbers make a different question, however alike the words are.
  const numbers = (raw.replace(/!\[[^\]]*\]\([^)]*\)/g, " ").match(/\p{N}+(\.\p{N}+)?/gu) ?? []).sort().join(",");
  return { id: q.id, grams, numbers, options: new Set(q.options.map(clean)) };
}
const overlap = (a: Set<string>, b: Set<string>) => {
  let both = 0;
  for (const x of a) if (b.has(x)) both++;
  return both / (a.size + b.size - both || 1);
};

/** For each incoming question, the closest one among `bank` and the incoming ones before it. */
export function nearDuplicates(incoming: Similar[], bank: Similar[] = []): Match[] {
  const all = [...bank, ...incoming].map(read);
  const frequency = new Map<string, number>();
  for (const q of all) for (const g of q.grams) frequency.set(g, (frequency.get(g) ?? 0) + 1);
  const index = new Map<string, number[]>(), found: Match[] = [];
  all.forEach((q, n) => {
    // Two texts this alike must share one of these rare pieces, so only those pairs are compared.
    const rare = [...q.grams].sort((x, y) => frequency.get(x)! - frequency.get(y)! || (x < y ? -1 : 1)).slice(0, q.grams.size - Math.ceil(TEXT * q.grams.size) + 1);
    if (n >= bank.length) {
      let best: Match | null = null;
      for (const m of new Set(rare.flatMap((g) => index.get(g) ?? []))) {
        const other = all[m];
        if (other.id === q.id || other.numbers !== q.numbers || overlap(q.options, other.options) < OPTIONS) continue;
        const score = overlap(q.grams, other.grams);
        if (score >= TEXT && (!best || score > best.score)) best = { a: q.id, b: other.id, score };
      }
      if (best) found.push(best);
    }
    // Every piece goes into the index, so a longer or shorter twin is still found.
    for (const g of q.grams) (index.get(g) ?? index.set(g, []).get(g)!).push(n);
  });
  return found;
}
