"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Shell, { useMe } from "@/shell/Shell";
import { supabase } from "@/lib/supabase";

const THEMES = [["light", "Light"], ["dark", "Dark"], ["amoled", "AMOLED"]] as const;

function Me() {
  const me = useMe();
  const router = useRouter();
  const [name, setName] = useState(me.display_name);
  const [theme, setTheme] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [shuffle, setShuffle] = useState(false);
  useEffect(() => {
    setTheme(document.documentElement.dataset.theme ?? "light");
    try { setShuffle(localStorage.getItem("shuffle") === "1"); } catch {}
  }, []);

  function choose(t: string) {
    document.documentElement.dataset.theme = t;
    setTheme(t);
    try { localStorage.setItem("theme", t); } catch {}
  }

  return (
    <>
      <h1 className="text-2xl font-bold">My profile</h1>
      <form className="card space-y-2" onSubmit={async (e) => {
        e.preventDefault();
        const { error } = await supabase.from("profiles").update({ display_name: name.trim() }).eq("id", me.id);
        setMsg(error ? { ok: false, text: error.message } : { ok: true, text: "Name saved." });
      }}>
        <label className="block">Display name<input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required /></label>
        {msg && <p className={msg.ok ? "success" : "error"} role="status">{msg.text}</p>}
        <button className="btn">Save</button>
      </form>
      <section className="card space-y-2">
        <h2 className="font-semibold">Theme</h2>
        <div className="flex gap-2">
          {THEMES.map(([v, l]) => <button key={v} className={`btn flex-1 ${theme === v ? "chip-on" : ""}`} aria-pressed={theme === v} onClick={() => choose(v)}>{l}</button>)}
        </div>
      </section>
      <label className="card flex items-center gap-3 cursor-pointer">
        <input type="checkbox" checked={shuffle} onChange={(e) => { setShuffle(e.target.checked); try { localStorage.setItem("shuffle", e.target.checked ? "1" : "0"); } catch {} }} />
        <span>Shuffle answer options<span className="muted block">Saved on this device.</span></span>
      </label>
      {me.role === "admin" && (
        <section className="card space-y-2">
          <h2 className="font-semibold">Admin</h2>
          <Link className="btn w-full" href="/admin">Question bank</Link>
        </section>
      )}
      <button className="btn w-full" onClick={async () => { await supabase.auth.signOut(); router.replace("/login"); }}>Log out</button>
    </>
  );
}

export default function Page() {
  return <Shell><Me /></Shell>;
}
