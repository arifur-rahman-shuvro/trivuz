"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { MeContext } from "./Shell";
import SpaceSwitcher, { rememberSpace } from "./SpaceSwitcher";
import Suspended from "./Suspended";
import RailToggle from "./RailToggle";
import { useRail } from "./useRail";
import { useProfile } from "./useProfile";
import { ADMIN_LINKS } from "./adminNav";
import AdminSearch from "./AdminSearch";
import Boot from "@/ui/loader/Boot";
import { can, type Perm } from "@/lib/roles";

const ICONS: Record<string, string> = {
  "/admin": "M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z",
  "/admin/questions": "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01",
  "/admin/import": "M12 5v14M5 12h14",
  "/admin/review": "M4 12l5 5L20 6",
  "/admin/exams": "M8 4h8M9 2h6v4H9zM6 4H5v18h14V4h-1M9 12h6M9 16h4",
  "/admin/users": "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 20c1.5-4 5-5 8-5s6.5 1 8 5",
  "/admin/more": "M5 12h.01M12 12h.01M19 12h.01",
  "/admin/curriculum": "M4 6h6l2 2h8v11H4z",
  "/admin/notes": "M6 3h9l4 4v14H6zM9 12h7M9 16h7",
  "/admin/reports": "M5 21V4h13l-2 4 2 4H5",
  "/admin/support": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5M12 17h.01",
  "/admin/sources": "M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1",
  "/admin/tournaments": "M8 4h8v6a4 4 0 0 1-8 0zM8 6H4v1a4 4 0 0 0 4 4M16 6h4v1a4 4 0 0 1-4 4M12 14v4M8 20h8",
  "/admin/matches": "M12 4 2 20h20zM12 10v4M12 17h.01",
  "/admin/players": "M12 3l2.5 5.5 6 .7-4.5 4 1.2 6-5.2-3-5.2 3 1.2-6-4.5-4 6-.7z",
  "/admin/announcements": "M4 10v4h3l9 5V5l-9 5zM19 9v6",
  "/admin/notifications": "M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4",
  "/admin/gamification": "M13 3 5 14h6l-1 7 8-11h-6z",
  "/admin/errors": "M9 9h6v7a3 3 0 0 1-6 0zM10 6h4M4 12h5M15 12h5M5 19l4-2M19 19l-4-2",
  "/admin/audit": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3 2",
  "/admin/loader": "M12 4 3 20h18zM12 4v16M3 20l9-7 9 7",
  "/admin/settings": "M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4",
};

/** The admin environment: its own colour, header and navigation. */
export default function AdminShell({ children, perm = "staff" }: { children: React.ReactNode; perm?: Perm }) {
  const path = usePathname();
  const [rail, collapse] = useRail();
  const { me, error } = useProfile();
  useEffect(() => { rememberSpace("admin"); }, []);

  return (
    <Boot ready={!!me} error={error} offlineLink={false}>{() => {
      if (!me) return null;
      if (me.suspended_at) return <Suspended reason={me.suspended_reason} />;
      if (!can(me.role, "staff")) return <main className="p-4 space-y-3"><p className="error">Only staff can open the admin panel.</p><Link href="/" className="btn">Back to the app</Link></main>;

      const links = ADMIN_LINKS.filter((l) => can(me.role, l.perm));
      // Four slots that suit this role, then "More" for the rest.
      const bar = ["/admin", "/admin/questions", "/admin/import", "/admin/review", "/admin/exams", "/admin/users"].map((h) => links.find((l) => l.href === h)).filter((l) => !!l).slice(0, 4);
      const here = links.find((l) => l.href === path);
      const slots = [...bar, { href: "/admin/more", label: "More" }];
      const found = slots.findIndex((s) => s.href === path);
      const active = found >= 0 ? found : slots.length - 1;
      const icon = (href: string, size: number) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0"><path d={ICONS[href]} /></svg>;
      const short: Record<string, string> = { "/admin": "Home", "/admin/import": "Add", "/admin/review": "Review", "/admin/users": "Users" };

      return (
        <MeContext.Provider value={me}>
          <div data-space="admin" className="min-h-dvh">
            <a href="#main" className="skip btn btn-primary">Skip to content</a>
            <header className="admin-top">
              <Link href="/admin" className="text-xl font-bold">ত্রিভুজ <span className="admin-badge">ADMIN</span></Link>
              <div className="flex items-center gap-2"><AdminSearch links={links} /><SpaceSwitcher me={me} space="admin" /></div>
            </header>
            <div className="frame admin-frame mx-auto max-w-[1600px] lg:grid" data-rail={rail ? "1" : undefined}>
              <aside className="admin-side">
                <nav aria-label="Admin sections" className="admin-nav">
                  {[...new Set(links.map((l) => l.group))].map((group) => (
                    <div key={group}>
                      <p className="admin-group">{group}</p>
                      {links.filter((l) => l.group === group).map((l) => (
                        <Link key={l.href} href={l.href} title={l.label} aria-current={path === l.href ? "page" : undefined} className={`admin-link ${path === l.href ? "chip-on" : ""}`}>{icon(l.href, 18)}<span>{l.label}</span></Link>
                      ))}
                    </div>
                  ))}
                </nav>
                <RailToggle rail={rail} onClick={collapse} />
              </aside>
              <main id="main" data-page="admin" data-section={path.split("/")[2] || "dashboard"} tabIndex={-1} className="p-4 space-y-4 min-w-0 pb-28 lg:pb-8 lg:px-8 lg:mx-auto lg:w-full lg:max-w-3xl">
                {here && path !== "/admin" && (
                  <nav aria-label="Breadcrumb" className="muted text-sm"><Link href="/admin" className="underline">Admin</Link> / {here.group} / <span aria-current="page">{here.label}</span></nav>
                )}
                {can(me.role, perm) ? children : <p className="error">Your role cannot open this page.</p>}
              </main>
            </div>
            <div className="dock fixed inset-x-0 bottom-0 z-20 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
              <nav aria-label="Admin" className="nav-bar" style={{ gridTemplateColumns: `repeat(${slots.length},1fr)` }}>
                <span aria-hidden="true" className="nav-slot" style={{ ["--i" as string]: active, width: `calc((100% - 12px) / ${slots.length})` }} />
                {slots.map((s, i) => (
                  <Link key={s.href} href={s.href} aria-current={i === active ? "page" : undefined} className="nav-item">
                    {icon(s.href, 22)}
                    {short[s.href] ?? s.label}
                  </Link>
                ))}
              </nav>
            </div>
          </div>
        </MeContext.Provider>
      );
    }}</Boot>
  );
}
