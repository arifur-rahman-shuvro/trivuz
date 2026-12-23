// Options that point at other options by position must keep their order.
const POSITIONAL = /above|below|all of|none of|both [a-f] |উপরের|নিচের|সবগুলো|কোনোটি|কোনটি নয়/i;

/** Display order of the options: order[shown] = original index. The same seed always gives the same order. */
export function optionOrder(seed: string, options: string[]): number[] {
  const order = options.map((_, i) => i);
  if (options.some((o) => POSITIONAL.test(o))) return order;
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  for (let i = order.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
    const j = h % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}
