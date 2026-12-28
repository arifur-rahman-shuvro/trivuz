/** Detail pages: title and header art. Outside the client module so the route can check the name. */
export const VIEWS = {
  subjects: ["All Subjects", "hero-bars"], chapters: ["By Chapter", "hero-checklist"], topics: ["By Topic", "hero-bars"],
  difficulty: ["By Difficulty", "hero-bars"], strong: ["Strong Topics", "hero-overview"], weak: ["Weak Topics", "hero-checklist"], boards: ["Board Exams", "hero-checklist"],
} as const;
export type View = keyof typeof VIEWS;
