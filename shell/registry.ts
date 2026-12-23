/** The navigation reads this list, so a new feature means one new entry. */
export type Tab = { href: string; label: string; icon: "home" | "revise" | "practice" | "history" | "progress"; also?: string[] };

export const TABS: readonly Tab[] = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/revise", label: "Revise", icon: "revise" },
  { href: "/practice", label: "Practice", icon: "practice", also: ["/session", "/exams"] },
  { href: "/history", label: "History", icon: "history" },
  { href: "/progress", label: "Progress", icon: "progress" },
];

/** -1 means the page is not under any tab (profile, admin). */
export function activeTab(path: string): number {
  return TABS.findIndex((t) => [t.href, ...(t.also ?? [])].some((h) => path === h || (h !== "/" && path.startsWith(h + "/"))));
}
