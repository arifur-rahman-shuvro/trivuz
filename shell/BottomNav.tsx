"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { TABS, activeTab, type Tab } from "./registry";

const PATHS: Record<Tab["icon"], string> = {
  home: "M3 11 12 4l9 7M5 10v10h5v-6h4v6h5V10",
  practice: "M8 5v14l11-7z",
  revise: "M4 12a8 8 0 1 1 2.5 5.8M4 19v-5h5",
  progress: "M5 20v-7M12 20V4M19 20v-10",
  compete: "M8 4h8v6a4 4 0 0 1-8 0zM8 6H4v1a4 4 0 0 0 4 4M16 6h4v1a4 4 0 0 1-4 4M12 14v4M8 20h8",
};

/** Floating bar on phones with a sliding highlight; a vertical list in the sidebar on large screens. */
export default function BottomNav() {
  const active = activeTab(usePathname());
  return (
    <nav aria-label="Primary" className="nav-bar">
      {active >= 0 && TABS[active].icon !== "practice" && <span aria-hidden="true" className="nav-slot" style={{ ["--i" as string]: active }} />}
      {TABS.map((t, i) => (
        <Link key={t.href} href={t.href} aria-current={i === active ? "page" : undefined} title={t.label} className={t.icon === "practice" ? "nav-item nav-practice" : "nav-item"}>
          <span className="nav-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[t.icon]} /></svg></span>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
