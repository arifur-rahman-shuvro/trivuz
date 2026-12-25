export const FORMATS = { single: "Championship (one round)", knockout: "Knockout", league: "League", swiss: "Swiss" } as const;
export const CATEGORIES = { public: "Public tournament", national: "National championship", ssc: "SSC championship", hsc: "HSC championship", subject: "Subject championship", chapter: "Chapter championship" } as const;
export const CADENCES = { once: "One time", daily: "Daily", weekly: "Weekly", monthly: "Monthly", seasonal: "Seasonal" } as const;

export type Status = "draft" | "published" | "running" | "completed" | "verified" | "archived" | "cancelled";
export type Tournament = {
  id: string; title: string; category: keyof typeof CATEGORIES; cadence: keyof typeof CADENCES; format: keyof typeof FORMATS; level: string | null;
  questions: number; duration_min: number; negative: number; rounds: number; round_minutes: number; max_players: number;
  reg_opens_at: string; reg_closes_at: string; starts_at: string; notes: string; reward_xp: number; repeat: boolean; status: Status; cancel_reason: string | null;
  players: number; registered: boolean; placement: number | null;
};
export type Standing = { me: boolean; pid: string; user_id: string | null; name: string; avatar: string | null; points: number; marks: number; seconds: number; played: number; eliminated_round: number | null; placement: number | null; disqualified: boolean };
export type Round = { round: number; opens_at: string; closes_at: string; exam_id: string; done: boolean; can_play: boolean; session: string | null };
export type Pairing = { round: number; board: number; a: string; b: string | null; mine: boolean; a_marks: number | null; b_marks: number | null; bye: boolean; winner: "a" | "b" | null; settled: boolean };
export type View = Tournament & { server_now: string; standings: Standing[]; schedule: Round[]; pairings: Pairing[]; disputes: { note: string; status: string; reply: string | null; at: string }[] };

/** The lifecycle step a student sees. */
export function phase(t: Pick<Tournament, "status" | "reg_opens_at" | "reg_closes_at">, now = Date.now()) {
  if (t.status === "published") return now < Date.parse(t.reg_opens_at) ? "Scheduled" : now < Date.parse(t.reg_closes_at) ? "Registration open" : "Registration closed";
  return { draft: "Draft", running: "In progress", completed: "Completed, results not yet verified", verified: "Results verified", archived: "Archived", cancelled: "Cancelled" }[t.status];
}
export const isOver = (s: Status) => s === "completed" || s === "verified" || s === "archived" || s === "cancelled";

export const span = (minutes: number) => (minutes % 1440 === 0 ? `${minutes / 1440} day${minutes === 1440 ? "" : "s"}` : minutes % 60 === 0 ? `${minutes / 60} hour${minutes === 60 ? "" : "s"}` : `${minutes} minutes`);

/** The public rules, written from the settings so they can never disagree with them. */
export function rules(t: Tournament) {
  const each = `Each round is one paper of ${t.questions} questions with ${t.duration_min} minutes, open for ${span(t.round_minutes)}. One attempt. Each right answer is 1 mark${t.negative > 0 ? `; each wrong answer loses ${t.negative}` : "; no negative marking"}.`;
  const format = {
    single: "Players are ranked by marks. On equal marks, the faster paper ranks higher.",
    knockout: "Players are paired each round and only the winner goes on. More marks wins; on equal marks the faster paper, then the earlier registration. With an odd number, the earliest registered player gets a free pass.",
    league: `Every round you face a different player, for up to ${t.rounds} rounds. A win is 3 points and a draw (equal marks) is 1. Ties in the table are broken by total marks, then time.`,
    swiss: `${t.rounds} rounds. Each round you face a player with a similar score whom you have not met. A win is 3 points, a draw 1, a free pass 3. Ties are broken by total marks, then time.`,
  }[t.format];
  return [
    each,
    format,
    t.format === "knockout" ? "If neither player takes the paper, the earlier registration goes on." : "Not taking a paper scores nothing for that round.",
    "If your connection drops, open the paper again to continue; the clock does not stop.",
    "Cheating or using more than one account leads to disqualification.",
    `Rewards after the results are verified: ${t.reward_xp} XP for 1st, ${Math.floor(t.reward_xp / 2)} for 2nd, ${Math.floor(t.reward_xp / 4)} for 3rd, 10 for everyone else who played.`,
  ];
}
