"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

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

  function cycleTheme() {
    const order = ["light", "dark", "amoled"];
    const next = order[(order.indexOf(document.documentElement.dataset.theme ?? "light") + 1) % 3];
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch {}
  }

  if (error) return <p className="error m-4">{error}</p>;
  if (!me) return <p className="muted p-6">Loading…</p>;

  const links = [["/", "Home"], ["/qbank", "QBank"], ...(me.role === "admin" ? [["/admin", "Curriculum"], ["/admin/import", "Add questions"], ["/admin/questions", "Questions"]] : [])];

  return (
    <MeContext.Provider value={me}>
      <header className="border-b" style={{ borderColor: "var(--line)", background: "var(--card)" }}>
        <div className="mx-auto max-w-5xl px-4 py-2 flex items-center gap-3">
          <Link href="/" className="text-xl font-bold" style={{ color: "var(--accent)" }}>ত্রিভুজ</Link>
          <span className="flex-1" />
          <button className="btn" onClick={cycleTheme} aria-label="Change theme">◐</button>
          <button className="btn" onClick={async () => { await supabase.auth.signOut(); router.replace("/login"); }}>Log out</button>
        </div>
        <nav className="mx-auto max-w-5xl px-4 pb-2 flex gap-2 overflow-x-auto">
          {links.map(([href, label]) => (
            <Link key={href} href={href} className={`btn shrink-0 ${path === href ? "chip-on" : ""}`}>{label}</Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-5xl p-4 space-y-4">
        {admin && me.role !== "admin" ? <p className="error">Only admins can open this page.</p> : children}
      </main>
    </MeContext.Provider>
  );
}
