"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import BottomNav from "./BottomNav";

export type Me = { id: string; display_name: string; role: "student" | "admin" };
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
      const { data: p, error } = await supabase.from("profiles").select("id,display_name,role").eq("id", data.session.user.id).single();
      if (!live) return;
      if (error) setError(error.message);
      else setMe(p as Me);
    })();
    return () => { live = false; };
  }, [router]);

  if (error) return <p className="error m-4">{error}</p>;
  if (!me) return <p className="muted p-6">Loading…</p>;

  // During a test the phone screen belongs to the question.
  const focus = path === "/session";

  return (
    <MeContext.Provider value={me}>
      <div className="mx-auto min-h-dvh max-w-5xl lg:grid lg:grid-cols-[220px_1fr]">
        <aside className="lg:sticky lg:top-0 lg:h-dvh lg:border-r lg:border-[var(--line)] lg:p-4">
          <Link href="/" className="hidden lg:block text-2xl font-bold mb-6 px-3" style={{ color: "var(--accent)" }}>ত্রিভুজ</Link>
          <div className={`fixed inset-x-0 bottom-0 z-20 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:static lg:p-0 ${focus ? "max-lg:hidden" : ""}`}>
            <BottomNav />
          </div>
        </aside>
        <div className={`min-w-0 ${focus ? "pb-6" : "pb-28 lg:pb-8"}`}>
          {!focus && (
            <header className="lg:hidden px-4 pt-3">
              <Link href="/" className="text-2xl font-bold" style={{ color: "var(--accent)" }}>ত্রিভুজ</Link>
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
