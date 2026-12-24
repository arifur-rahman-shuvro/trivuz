export type Mission = { key: string; period: "daily" | "weekly" | "monthly" | "season"; kind: string; name: string; tier: string; param: number; target: number; progress: number; done: boolean; xp: number; ends: string; scope_id: string | null; scope_name: string | null };
export type Quests = { level_before: number; new: string[]; active: Mission[]; history: { name: string; scope_name: string | null; at: string; xp: number }[] };
export type BossRules = { key: string; name: string; icon: string; tier: string; scope_name: string | null; need: number; lives: number | null; xp: number };
export type BossResult = { session_id: string; key: string; tier: string; scope_name: string | null; won: boolean; correct: number; answered: number; need: number; medal: "gold" | "silver" | "bronze" | null; xp: number; finished_at: string };

export const PERIODS = { daily: "Today", weekly: "This week", monthly: "This month", season: "This season" } as const;
export const MEDALS = { gold: "🥇", silver: "🥈", bronze: "🥉" } as const;

/** Whole days left, counting today. `ends` is the first day after the period. */
export const daysLeft = (ends: string, today: string) => Math.max(0, Math.round((Date.parse(ends) - Date.parse(today)) / 86400000));

/** Live state of a battle from the answers revealed so far. The database decides the final result. */
export function battle(rules: Pick<BossRules, "need" | "lives">, answers: { right: boolean | null }[]) {
  const right = answers.filter((a) => a.right === true).length;
  const wrong = answers.filter((a) => a.right === false).length;
  const lives = rules.lives === null ? null : Math.max(0, rules.lives - wrong);
  return { right, wrong, lives, hp: Math.max(0, Math.round((100 * (rules.need - right)) / rules.need)), won: right >= rules.need, out: lives === 0 };
}
