import type { Points } from "./score";

export type Mode = "quick" | "ranked" | "team" | "ffa";
export type Format = "standard" | "speed" | "accuracy" | "survival" | "mixed";
export type Kind = "mixed" | "subject" | "chapter" | "topic";

export const MODES: Record<Mode, [string, string]> = {
  quick: ["Quick 1v1", "Just for fun, no rating"],
  ranked: ["Ranked 1v1", "Changes your rating"],
  team: ["2v2 Team", "Scores add up with a teammate"],
  ffa: ["Free-for-all", "3 or 4 players"],
};
export const FORMATS: Record<Format, [string, string]> = {
  standard: ["Standard", "10 questions, each with its own timer"],
  speed: ["Speed", "12 seconds each; faster right answers break ties"],
  accuracy: ["Accuracy", "Each question has its own timer"],
  survival: ["Survival", "One wrong or missed answer and you are out"],
  mixed: ["Mixed", "Accuracy first, then speed"],
};

export type Player = { me: boolean; pid: string; name: string; avatar: string | null; team: number; forfeited: boolean; outcome: "win" | "loss" | "draw" | null; placement: number | null; delta: number | null; score: number; connected: boolean; answered: boolean };
export type Question = { stem: string; stimulus: string | null; statements: string[]; options: string[]; selected: number | null; correct: number | null };
export type Match = {
  id: string; status: "waiting" | "live" | "done" | "cancelled"; mode: Mode; format: Format; scope_name: string | null; size: number;
  seconds: number; gap: number; total: number; server_now: string; starts_at: string | null; position: number; eliminated: boolean;
  question: Question | null;
  closes_at?: string | null; rules?: { correct: number; wrong: number; skip: number; bonus: number[] } | null;
  review: { stem: string; options: string[]; correct: number; explanation: string | null; selected: number | null; points?: Points | null }[] | null;
  players: Player[];
};
export type Past = { id: string; mode: Mode; format: Format; scope_name: string | null; at: string; outcome: Player["outcome"]; placement: number | null; score: number; correct: number; total: number; delta: number | null };
export type Home = { rating: { rating: number; games: number; wins: number } | null; live: string | null; history: Past[] };

export const PLACEMENTS = 5;
const TIERS = [["Master", 1600], ["Diamond", 1450], ["Platinum", 1300], ["Gold", 1150], ["Silver", 1000], ["Bronze", 0]] as const;

/** No tier is shown until the placement matches are played. */
export function tier(rating: number, games: number) {
  if (games < PLACEMENTS) return "Unranked";
  return TIERS.find(([, from]) => rating >= from)![0];
}
/** The next tier and the points still needed, or null at the top. */
export function nextTier(rating: number) {
  const next = [...TIERS].reverse().find(([, from]) => from > rating);
  return next ? { name: next[0], need: next[1] - rating } : null;
}

/** Where the clock stands. `now` is server time in milliseconds. */
export function clock(m: Pick<Match, "starts_at" | "seconds" | "gap" | "position" | "closes_at">, now: number) {
  const start = m.starts_at ? Date.parse(m.starts_at) : NaN;
  if (Number.isNaN(start)) return { countdown: 0, left: 0 };
  if (now < start) return { countdown: Math.ceil((start - now) / 1000), left: 0 };
  // Questions can have different timers, so the server says when this one closes.
  const closes = m.closes_at ? Date.parse(m.closes_at) : start + (Math.max(1, m.position) - 1) * (m.seconds + m.gap) * 1000 + m.seconds * 1000;
  return { countdown: 0, left: Math.max(0, Math.min(m.seconds, Math.ceil((closes - now) / 1000))) };
}

export const place = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th"}`;
