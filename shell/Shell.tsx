"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import BottomNav from "./BottomNav";
import Bell from "./Bell";
import ThemeToggle from "./ThemeToggle";
import RailToggle from "./RailToggle";
import { useWide } from "./useWide";
import { useRail } from "./useRail";
import SpaceSwitcher from "./SpaceSwitcher";
import Avatar from "@/ui/Avatar";
import Suspended from "./Suspended";
import Skeleton from "@/ui/Skeleton";
import { useProfile } from "./useProfile";
import { can } from "@/lib/roles";
import type { Profile } from "@/lib/profile";

export type Me = Profile;
export const MeContext = createContext<Me | null>(null);
export const useMe = () => useContext(MeContext)!;

/** Pages drawn on the shared sky background. A running match keeps the plain look. */
const SKY = /^\/(exams|me|inbox|quests|arena|friends|room|history|ranks|revise\/notebook|tournaments(\/view)?)\/?$/;

/** The student environment, mounted once by AppFrame. Admin pages use AdminShell. */
export default function Shell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const { me, error } = useProfile();
  const wide = useWide();
  const staff = !!me && can(me.role, "staff");
  const [rail, collapse] = useRail();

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

  if (error && !me) return (
    <div className="m-4 space-y-3">
      <p className="error" role="alert">Could not load. Check your internet connection.</p>
      <p className="muted">{error}</p>
      <button className="btn btn-primary w-full" onClick={() => location.reload()}>Try again</button>
      <a href="/offline" className="btn w-full">Practise offline</a>
    </div>
  );
  // Just after onboarding the old copy has no level yet; wait for the fresh one.
  if (!me || (!me.level && me.role === "student" && path !== "/onboarding")) return <div className="mx-auto max-w-3xl p-4"><Skeleton /></div>;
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
      <div className="student-frame mx-auto min-h-dvh max-w-[1440px]" data-rail={rail ? "1" : undefined} data-home={path === "/" ? "1" : undefined} data-exam={path === "/session" ? "1" : undefined} data-custom={path === "/practice/custom" ? "1" : undefined} data-sky={SKY.test(path) ? "1" : undefined} data-bright={path === "/" || path === "/session" || SKY.test(path) || /^\/(practice|compete|progress)/.test(path) || (path.startsWith("/revise") && path !== "/revise/notebook") ? "1" : undefined} data-progress={path.startsWith("/progress") ? "1" : undefined} data-compete={path.startsWith("/compete") ? (path === "/compete" ? "1" : "more") : undefined} data-revise={path.startsWith("/revise") && path !== "/revise/notebook" ? "1" : undefined} data-practice={path.startsWith("/practice") ? "1" : undefined}>
        <aside className="topbar">
          <Link href="/" aria-label="ত্রিভুজ home" className="brand hidden lg:flex"><span className="brand-mark" aria-hidden="true">△</span>ত্রিভুজ</Link>
          <div className={`dock fixed inset-x-0 bottom-0 z-20 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:static lg:p-0 ${focus ? "max-lg:hidden" : ""}`}>
            <BottomNav />
          </div>
          <div className="side-foot hidden lg:flex">
            {wide && <Bell prefs={me.notify} />}{wide && <ThemeToggle wide />}{account(true)}
            <RailToggle rail={rail} onClick={collapse} what="menu" />
          </div>
        </aside>
        <div className={`student-body min-w-0 ${focus ? "pb-6" : "pb-28 lg:pb-8"}`}>
          {!focus && (
            <header className="mobile-top lg:hidden">
              <Link href="/" className="brand"><span className="brand-mark" aria-hidden="true">△</span>ত্রিভুজ</Link>
              <div className="flex items-center gap-2">{wide === false && <Bell prefs={me.notify} />}{wide === false && <ThemeToggle />}{account(false)}</div>
            </header>
          )}
          <main id="main" data-page={path.split("/")[1] || "home"} tabIndex={-1} className="p-4 space-y-4 lg:px-8 lg:pt-6 lg:mx-auto lg:w-full lg:max-w-3xl">{children}</main>
        </div>
      </div>
    </MeContext.Provider>
  );
}
