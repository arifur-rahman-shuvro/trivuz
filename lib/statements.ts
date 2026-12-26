// For "i, ii, iii" questions: which statement did the chosen option get wrong?
const NUMERALS = ["i", "ii", "iii", "iv", "v", "vi"];

export const numerals = (option: string) => new Set((option.toLowerCase().match(/[a-z]+/g) ?? []).filter((w) => NUMERALS.includes(w)));

export function statementHint(options: string[], chosen: number, correct: number): string | null {
  const mine = numerals(options[chosen] ?? ""), right = numerals(options[correct] ?? "");
  if (!mine.size || !right.size || chosen === correct) return null;
  const list = (a: Set<string>, b: Set<string>) => NUMERALS.filter((n) => a.has(n) && !b.has(n)).join(", ");
  const extra = list(mine, right), missed = list(right, mine);
  return [extra && `You counted ${extra} as correct, but it is not.`, missed && `You left out ${missed}.`].filter(Boolean).join(" ") || null;
}
