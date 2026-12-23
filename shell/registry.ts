/** The navigation reads this list, so a new feature means one new entry. */
export type Tab = { href: string; label: string; icon: "home" | "qbank" | "revise" | "progress" | "me"; also?: string[] };

export const TABS: readonly Tab[] = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/qbank", label: "QBank", icon: "qbank", also: ["/session"] },
  { href: "/revise", label: "Revise", icon: "revise" },
  { href: "/progress", label: "Progress", icon: "progress" },
  { href: "/me", label: "Me", icon: "me", also: ["/admin"] },
];

export function activeTab(path: string): number {
  const i = TABS.findIndex((t) => [t.href, ...(t.also ?? [])].some((h) => path === h || (h !== "/" && path.startsWith(h + "/"))));
  return i < 0 ? 0 : i;
}
