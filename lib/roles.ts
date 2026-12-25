export type Role = "student" | "editor" | "reviewer" | "exam_manager" | "tournament_manager" | "support" | "admin";
export type Perm = "staff" | "content" | "review" | "exams" | "tournaments" | "users" | "admin";

export const ROLE_LABELS: Record<Role, string> = { student: "Student", editor: "Content editor", reviewer: "Reviewer", exam_manager: "Exam manager", tournament_manager: "Tournament manager", support: "Support moderator", admin: "Super admin" };

const GRANTS: Record<Role, Perm[]> = {
  student: [],
  editor: ["staff", "content"],
  reviewer: ["staff", "content", "review"],
  exam_manager: ["staff", "exams"],
  tournament_manager: ["staff", "tournaments"],
  support: ["staff", "users"],
  admin: ["staff", "content", "review", "exams", "tournaments", "users", "admin"],
};

/** Keep in step with public.can() in the database, which is what actually enforces it. */
export const can = (role: Role, perm: Perm) => GRANTS[role]?.includes(perm) ?? false;
