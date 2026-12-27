import type { Perm } from "../lib/roles.ts";

export type AdminLink = { href: string; label: string; group: string; perm: Perm };

export const ADMIN_LINKS: readonly AdminLink[] = [
  { href: "/admin", label: "Dashboard", group: "Overview", perm: "staff" },
  { href: "/admin/questions", label: "Questions", group: "Content", perm: "content" },
  { href: "/admin/import", label: "Add questions", group: "Content", perm: "content" },
  { href: "/admin/review", label: "Review queue", group: "Content", perm: "review" },
  { href: "/admin/curriculum", label: "Curriculum", group: "Content", perm: "content" },
  { href: "/admin/notes", label: "Notes and formulas", group: "Content", perm: "content" },
  { href: "/admin/reports", label: "Reports", group: "Content", perm: "content" },
  { href: "/admin/support", label: "Support and quality", group: "Content", perm: "content" },
  { href: "/admin/sources", label: "Question sources", group: "Content", perm: "content" },
  { href: "/admin/exams", label: "Exams", group: "Assessment", perm: "exams" },
  { href: "/admin/tournaments", label: "Tournaments", group: "Assessment", perm: "tournaments" },
  { href: "/admin/users", label: "Users and roles", group: "People", perm: "users" },
  { href: "/admin/matches", label: "Match flags", group: "People", perm: "users" },
  { href: "/admin/players", label: "Players and ranks", group: "People", perm: "users" },
  { href: "/admin/announcements", label: "Announcements", group: "Platform", perm: "admin" },
  { href: "/admin/notifications", label: "Notifications", group: "Platform", perm: "admin" },
  { href: "/admin/gamification", label: "XP and battles", group: "Platform", perm: "admin" },
  { href: "/admin/errors", label: "App errors", group: "Platform", perm: "admin" },
  { href: "/admin/audit", label: "Audit log", group: "Platform", perm: "admin" },
  { href: "/admin/settings", label: "Settings", group: "Platform", perm: "admin" },
  { href: "/admin/loader", label: "Loading screen", group: "Platform", perm: "admin" },
];
