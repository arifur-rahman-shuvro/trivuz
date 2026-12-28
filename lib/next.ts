// The one thing Home suggests doing now. Plain rules, first match wins, each with its reason.
export type Step = { title: string; why: string; href: string; label: string };
export type Signals = {
  openSession: string | null;
  liveMatch: string | null;
  openExam: string | null;
  due: number;
  weak: { topic: string; accuracy: number; attempts: number } | null;
  todayAnswered: number;
  dailyTarget: number;
};

export function nextStep(s: Signals): Step {
  if (s.liveMatch) return { title: "Your battle is live", why: "The other player is waiting.", href: `/arena/match?id=${s.liveMatch}`, label: "Rejoin" };
  if (s.openSession) return { title: "Finish your last test", why: "Your answers are saved.", href: `/session?id=${s.openSession}`, label: "Continue" };
  if (s.openExam) return { title: s.openExam, why: "This exam is open now and closes on a set time.", href: "/exams", label: "Go to exam" };
  if (s.due >= 5) return { title: `Revise ${Math.min(s.due, 30)} questions`, why: `${s.due} are due. They fade if left too long.`, href: "/revise", label: "Start revision" };
  if (s.weak) return { title: `Strengthen ${s.weak.topic}`, why: `${s.weak.accuracy}% right on your first ${s.weak.attempts} tries.`, href: "/revise", label: "Practise it" };
  const left = s.dailyTarget - s.todayAnswered;
  if (left > 0) return { title: "10-minute mission", why: `${left} more ${left === 1 ? "question" : "questions"} to reach today's target.`, href: "/practice/explore", label: "Start" };
  return { title: "Target done. Try a mock exam", why: "Practise under real exam timing.", href: "/exams", label: "See exams" };
}
