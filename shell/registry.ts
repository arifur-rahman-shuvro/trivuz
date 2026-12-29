/** The navigation reads this list, so a new feature means one new entry. */
export type Tab = { href: string; label: string; icon: "home" | "revise" | "practice" | "compete" | "progress"; also?: string[] };

export const TABS: readonly Tab[] = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/revise", label: "Revision", icon: "revise" },
  { href: "/practice", label: "Practice", icon: "practice", also: ["/session", "/exams"] },
  { href: "/compete", label: "Compete", icon: "compete", also: ["/arena", "/friends", "/room", "/tournaments", "/ranks", "/quests"] },
  { href: "/progress", label: "Progress", icon: "progress", also: ["/history"] },
];

/** -1 means the page is not under any tab (profile, admin). */
export function activeTab(path: string): number {
  return TABS.findIndex((t) => [t.href, ...(t.also ?? [])].some((h) => path === h || (h !== "/" && path.startsWith(h + "/"))));
}
