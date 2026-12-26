export type Notify = { off?: string[]; hour?: number; quiet_from?: number; quiet_to?: number };
export type Inbox = { unread: number; items: { id: number; kind: string; title: string; body: string; href: string; created_at: string; read: boolean }[] };

export const KINDS: Record<string, string> = {
  study: "Daily study reminder", streak: "Streak reminder", revision: "Revision reminder", mission: "Mission reminder", badge: "New badges", level: "Level up",
  exam: "Exam reminder", test: "New tests", result: "Exam results", announce: "Announcements", friend: "Friend requests", challenge: "Challenges", tournament: "Tournament news", schedule: "Tournament round reminder",
};

/** Quiet hours may run past midnight. */
export function quiet(p: Notify, hour: number) {
  const { quiet_from: a, quiet_to: b } = p;
  if (a === undefined || b === undefined || a === b) return false;
  return a < b ? hour >= a && hour < b : hour >= a || hour < b;
}
