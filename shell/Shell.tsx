"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import BottomNav from "./BottomNav";
import { PROFILE_COLUMNS, type Profile } from "@/lib/profile";

export type Me = Profile;
const MeContext = createContext<Me | null>(null);
export const useMe = () => useContext(MeContext)!;

export default function Shell({ children, admin }: { children: React.ReactNode; admin?: boolean }) {
  const router = useRouter();
  const path = usePathname();
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) return router.replace("/login");
      const { data: p, error } = await supabase.from("profiles").select(PROFILE_COLUMNS).eq("id", data.session.user.id).single();
      if (!live) return;
      if (error) setError(error.message);
      else if (!(p as unknown as Me).level && (p as unknown as Me).role !== "admin" && location.pathname !== "/onboarding") router.replace("/onboarding");
      else setMe(p as unknown as Me);
    })();
    return () => { live = false; };
  }, [router]);

  if (error) return <p className="error m-4">{error}</p>;
  if (!me) return <p className="muted p-6">Loading…</p>;

  // During a test the phone screen belongs to the question.
  const focus = path === "/session" || path === "/onboarding";
  const avatar = <span className="avatar" aria-hidden="true">{me.avatar ?? [...me.display_name.trim()][0]?.toUpperCase() ?? "?"}</span>;

  return (
    <MeContext.Provider value={me}>
      <div className="mx-auto min-h-dvh max-w-5xl lg:grid lg:grid-cols-[220px_1fr] print:block">
        <aside className="lg:sticky lg:top-0 lg:h-dvh lg:border-r lg:border-[var(--line)] lg:p-4 lg:flex lg:flex-col">
          <Link href="/" className="hidden lg:block text-2xl font-bold mb-6 px-3" style={{ color: "var(--accent)" }}>ত্রিভুজ</Link>
          <div className={`fixed inset-x-0 bottom-0 z-20 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:static lg:p-0 ${focus ? "max-lg:hidden" : ""}`}>
            <BottomNav />
          </div>
          <Link href="/me" className="hidden lg:flex items-center gap-3 mt-auto px-3 py-2" aria-current={path === "/me" ? "page" : undefined}>
            {avatar}<span className="truncate">{me.display_name}</span>
          </Link>
        </aside>
        <div className={`min-w-0 ${focus ? "pb-6" : "pb-28 lg:pb-8"}`}>
          {!focus && (
            <header className="lg:hidden px-4 pt-3 flex items-center justify-between">
              <Link href="/" className="text-2xl font-bold" style={{ color: "var(--accent)" }}>ত্রিভুজ</Link>
              <Link href="/me" aria-label="My profile">{avatar}</Link>
            </header>
          )}
          <main className="p-4 space-y-4">
            {admin && me.role !== "admin" ? <p className="error">Only admins can open this page.</p> : children}
          </main>
        </div>
      </div>
    </MeContext.Provider>
  );
}
