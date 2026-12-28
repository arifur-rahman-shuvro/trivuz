/** Small facts shown on the Compete screen. */
const dhaka = (at: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(at);

/** A season is a calendar quarter in Bangladesh time, like season quests. */
export function season(at = new Date()) {
  const [y, m] = dhaka(at).split("-").map(Number);
  return `Q${Math.ceil(m / 3)} ${y}`;
}

/** Wins in a row, counting back from the latest match. `history` is newest first. */
export function winStreak(history: { outcome: string | null }[]) {
  const end = history.findIndex((m) => m.outcome !== "win");
  return end < 0 ? history.length : end;
}

/** Time until `ends` (a date) begins in Bangladesh. */
export function resetIn(ends: string, now: number) {
  const minutes = Math.max(0, Math.ceil((Date.parse(`${ends}T00:00:00+06:00`) - now) / 60000));
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

export const short = (n: number) => (n < 1000 ? String(n) : `${(Math.floor(n / 100) / 10).toFixed(1).replace(/\.0$/, "")}K`);
