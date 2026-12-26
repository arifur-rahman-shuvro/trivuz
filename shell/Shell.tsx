"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import BottomNav from "./BottomNav";
import Bell from "./Bell";
import SpaceSwitcher from "./SpaceSwitcher";
import Avatar from "@/ui/Avatar";
import Suspended from "./Suspended";
import { useProfile } from "./useProfile";
import { can } from "@/lib/roles";
import type { Profile } from "@/lib/profile";

export type Me = Profile;
export const MeContext = createContext<Me | null>(null);
export const useMe = () => useContext(MeContext)!;

/** The student environment. Admin pages use AdminShell. */
export default function Shell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const { me, error } = useProfile();
  const [wide, setWide] = useState<boolean | null>(null);
  useEffect(() => {
    const q = window.matchMedia("(min-width: 1024px)");
    const set = () => setWide(q.matches);
    set();
    q.addEventListener("change", set);
    return () => q.removeEventListener("change", set);
  }, []);
  const staff = !!me && can(me.role, "staff");
  // The sidebar can shrink to icons on large screens; the choice stays on this device.
  const [rail, setRail] = useState(() => { try { return localStorage.getItem("rail") === "1"; } catch { return false; } });
  const collapse = () => { setRail(!rail); try { localStorage.setItem("rail", rail ? "0" : "1"); } catch {} };

  // Each screen gets its own title, so screen readers and tabs can tell them apart.
  useEffect(() => {
    const name = path === "/" ? "Home" : path.split("/")[1];
    document.title = `${name[0].toUpperCase()}${name.slice(1)} · ত্রিভুজ`;
  }, [path, me]);

  // Staff who were last in the admin panel reopen there.
  useEffect(() => {
    if (!staff || path !== "/") return;
    try {
      if (!sessionStorage.getItem("opened") && localStorage.getItem("space") === "admin") router.replace("/admin");
      sessionStorage.setItem("opened", "1");
    } catch {}
  }, [staff, path, router]);

  if (error) return (
    <div className="m-4 space-y-3">
      <p className="error" role="alert">Could not load. Check your internet connection.</p>
      <p className="muted">{error}</p>
      <button className="btn btn-primary w-full" onClick={() => location.reload()}>Try again</button>
      <a href="/offline" className="btn w-full">Practise offline</a>
    </div>
  );
  if (!me) return <p className="muted p-6">Loading…</p>;
  if (me.suspended_at) return <Suspended reason={me.suspended_reason} />;

  // During a test the phone screen belongs to the question.
  const focus = path === "/session" || path === "/onboarding" || path === "/arena/match";
  const account = (wide: boolean) => staff ? <SpaceSwitcher me={me} space="student" wide={wide} /> : (
    <Link href="/me" aria-label="My Space" className={wide ? "flex items-center gap-3 px-3 py-2" : ""} aria-current={path === "/me" ? "page" : undefined}>
      <Avatar me={me} />{wide && <span className="truncate">{me.display_name}</span>}
    </Link>
  );

  return (
    <MeContext.Provider value={me}>
      <a href="#main" className="skip btn btn-primary">Skip to content</a>
      <div className="frame mx-auto min-h-dvh max-w-[1360px] lg:grid print:block" data-rail={rail ? "1" : undefined}>
        <aside className="lg:sticky lg:top-0 lg:h-dvh lg:border-r lg:border-[var(--line)] lg:p-4 lg:flex lg:flex-col">
          <Link href="/" aria-label="ত্রিভুজ home" className={`hidden lg:block text-2xl font-bold mb-6 ${rail ? "text-center" : "px-3"}`} style={{ color: "var(--accent)" }}>{rail ? "△" : "ত্রিভুজ"}</Link>
          <div className={`fixed inset-x-0 bottom-0 z-20 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:static lg:p-0 ${focus ? "max-lg:hidden" : ""}`}>
            <BottomNav />
          </div>
          <div className="side-foot hidden lg:flex mt-auto flex-col gap-1">
            {wide && <Bell prefs={me.notify} wide={!rail} />}{account(!rail)}
            <button type="button" className="rail-toggle" onClick={collapse} aria-expanded={!rail} aria-label={rail ? "Expand sidebar" : "Collapse sidebar"} title={rail ? "Expand sidebar" : "Collapse sidebar"}>
              <span aria-hidden="true">{rail ? "»" : "«"}</span>{!rail && <span>Collapse</span>}
            </button>
          </div>
        </aside>
        <div className={`min-w-0 ${focus ? "pb-6" : "pb-28 lg:pb-8"}`}>
          {!focus && (
            <header className="lg:hidden px-4 pt-3 flex items-center justify-between">
              <Link href="/" className="text-2xl font-bold" style={{ color: "var(--accent)" }}>ত্রিভুজ</Link>
              <div className="flex items-center gap-2">{wide === false && <Bell prefs={me.notify} />}{account(false)}</div>
            </header>
          )}
          <main id="main" tabIndex={-1} className="p-4 space-y-4 lg:px-8 lg:pt-6 lg:mx-auto lg:w-full lg:max-w-3xl">{children}</main>
        </div>
      </div>
    </MeContext.Provider>
  );
}
