export type Badge = { key: string; metric: string; tier: number; name: string; icon: string; unit: string; threshold: number; xp: number; active: boolean };
export type Cosmetic = { key: string; kind: "title" | "frame" | "accessory"; label: string; value: string; min_level: number; min_badges: number };
export type Progression = {
  xp: number; level: number; step: number; leveled_up: boolean; today_xp: number; streak: number; best_streak: number; week_streak: number; multiplier: number;
  metrics: Record<string, number>; subjects: { name: string; xp: number }[]; badges: { key: string; at: string }[]; new: string[];
  history: { kind: string; amount: number; at: string }[];
};

export const TIERS = ["Bronze", "Silver", "Gold", "Platinum", "Diamond"];
export const KINDS: Record<string, string> = { first: "Correct answer", review: "Spaced review", exam: "Exam answer", test: "Test finished", target: "Daily target", streak: "Streak milestone", badge: "Badge reward", quest: "Mission complete", boss: "Boss defeated", match: "Arena match", tournament: "Tournament reward" };
/** Every 50 levels is one prestige star. */
export const prestige = (level: number) => Math.floor((level - 1) / 50);

/** Level n starts at step × n × (n − 1) XP. The database uses the same rule. */
export const xpForLevel = (level: number, step: number) => step * level * (level - 1);
export function levelProgress(xp: number, level: number, step: number) {
  const from = xpForLevel(level, step), to = xpForLevel(level + 1, step);
  return { into: xp - from, need: to - from, percent: Math.min(100, Math.max(0, Math.round((100 * (xp - from)) / (to - from)))) };
}

export const MASTERY = ["Not started", "Learning", "Familiar", "Proficient", "Mastered"] as const;
/** Index into MASTERY. "Mastered" matches the database: 5 or more questions, 90% currently correct. */
export function mastery(total: number, attempted: number, correct: number) {
  if (!attempted) return 0;
  const share = correct / total;
  if (share >= 0.9 && total >= 5) return 4;
  return share >= 0.75 ? 3 : share >= 0.5 ? 2 : 1;
}
