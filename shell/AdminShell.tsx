"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { MeContext } from "./Shell";
import SpaceSwitcher, { rememberSpace } from "./SpaceSwitcher";
import Suspended from "./Suspended";
import { useProfile } from "./useProfile";
import { ADMIN_LINKS } from "./adminNav";
import AdminSearch from "./AdminSearch";
import Skeleton from "@/ui/Skeleton";
import { can, type Perm } from "@/lib/roles";

const ICONS: Record<string, string> = {
  "/admin": "M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z",
  "/admin/questions": "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01",
  "/admin/import": "M12 5v14M5 12h14",
  "/admin/review": "M4 12l5 5L20 6",
  "/admin/exams": "M8 4h8M9 2h6v4H9zM6 4H5v18h14V4h-1M9 12h6M9 16h4",
  "/admin/users": "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 20c1.5-4 5-5 8-5s6.5 1 8 5",
  "/admin/more": "M5 12h.01M12 12h.01M19 12h.01",
};

/** The admin environment: its own colour, header and navigation. */
export default function AdminShell({ children, perm = "staff" }: { children: React.ReactNode; perm?: Perm }) {
  const path = usePathname();
  const { me, error } = useProfile();
  useEffect(() => { rememberSpace("admin"); }, []);

  if (error) return <p className="error m-4">{error}</p>;
  if (!me) return <div className="p-6"><Skeleton /></div>;
  if (me.suspended_at) return <Suspended reason={me.suspended_reason} />;
  if (!can(me.role, "staff")) return <main className="p-4 space-y-3"><p className="error">Only staff can open the admin panel.</p><Link href="/" className="btn">Back to the app</Link></main>;

  const links = ADMIN_LINKS.filter((l) => can(me.role, l.perm));
  // Four slots that suit this role, then "More" for the rest.
  const bar = ["/admin", "/admin/questions", "/admin/import", "/admin/review", "/admin/exams", "/admin/users"].map((h) => links.find((l) => l.href === h)).filter((l) => !!l).slice(0, 4);
  const here = links.find((l) => l.href === path);
  const slots = [...bar, { href: "/admin/more", label: "More" }];
  const found = slots.findIndex((s) => s.href === path);
  const active = found >= 0 ? found : slots.length - 1;
  const short: Record<string, string> = { "/admin": "Home", "/admin/import": "Add", "/admin/review": "Review", "/admin/users": "Users" };

  return (
    <MeContext.Provider value={me}>
      <div data-space="admin" className="min-h-dvh">
        <a href="#main" className="skip btn btn-primary">Skip to content</a>
        <header className="admin-top">
          <Link href="/admin" className="text-xl font-bold">ত্রিভুজ <span className="admin-badge">ADMIN</span></Link>
          <div className="flex items-center gap-2"><AdminSearch links={links} /><SpaceSwitcher me={me} space="admin" /></div>
        </header>
        <div className="mx-auto max-w-6xl lg:grid lg:grid-cols-[220px_1fr]">
          <nav aria-label="Admin sections" className="hidden lg:block p-4 space-y-1">
            {[...new Set(links.map((l) => l.group))].map((group) => (
              <div key={group}>
                <p className="muted uppercase text-xs font-semibold px-3 pt-3">{group}</p>
                {links.filter((l) => l.group === group).map((l) => (
                  <Link key={l.href} href={l.href} aria-current={path === l.href ? "page" : undefined} className={`block rounded-lg px-3 py-2 font-medium ${path === l.href ? "chip-on" : ""}`}>{l.label}</Link>
                ))}
              </div>
            ))}
          </nav>
          <main id="main" tabIndex={-1} className="p-4 space-y-4 min-w-0 pb-28 lg:pb-8">
            {here && path !== "/admin" && (
              <nav aria-label="Breadcrumb" className="muted text-sm"><Link href="/admin" className="underline">Admin</Link> / {here.group} / <span aria-current="page">{here.label}</span></nav>
            )}
            {can(me.role, perm) ? children : <p className="error">Your role cannot open this page.</p>}
          </main>
        </div>
        <div className="fixed inset-x-0 bottom-0 z-20 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
          <nav aria-label="Admin" className="nav-bar" style={{ gridTemplateColumns: `repeat(${slots.length},1fr)` }}>
            <span aria-hidden="true" className="nav-slot" style={{ ["--i" as string]: active, width: `calc((100% - 12px) / ${slots.length})` }} />
            {slots.map((s, i) => (
              <Link key={s.href} href={s.href} aria-current={i === active ? "page" : undefined} className="nav-item">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[s.href]} /></svg>
                {short[s.href] ?? s.label}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </MeContext.Provider>
  );
}
