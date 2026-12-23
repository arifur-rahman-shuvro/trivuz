"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { TABS, activeTab, type Tab } from "./registry";

const PATHS: Record<Tab["icon"], string> = {
  home: "M3 11 12 4l9 7M5 10v10h5v-6h4v6h5V10",
  qbank: "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01",
  revise: "M4 12a8 8 0 1 1 2.5 5.8M4 19v-5h5",
  progress: "M5 20v-7M12 20V4M19 20v-10",
  me: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 20c1.5-4 5-5 8-5s6.5 1 8 5",
};

/** Floating bar on phones with a sliding highlight; a vertical list in the sidebar on large screens. */
export default function BottomNav() {
  const active = activeTab(usePathname());
  return (
    <nav aria-label="Primary" className="nav-bar">
      <span aria-hidden="true" className="nav-slot" style={{ ["--i" as string]: active }} />
      {TABS.map((t, i) => (
        <Link key={t.href} href={t.href} aria-current={i === active ? "page" : undefined} className="nav-item">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[t.icon]} /></svg>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
