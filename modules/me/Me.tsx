"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Shell, { useMe } from "@/shell/Shell";
import { rpc, supabase } from "@/lib/supabase";
import ProfileFields, { type Draft } from "@/ui/ProfileFields";
import { studyTime } from "@/lib/profile";
import { can } from "@/lib/roles";
import { rememberSpace } from "@/shell/SpaceSwitcher";
import { signOut } from "@/lib/push";
import InstallCard from "@/ui/InstallCard";
import { lowData } from "@/lib/lowData";

const THEMES = [["light", "Light"], ["dark", "Dark"], ["amoled", "AMOLED"]] as const;

function Me() {
  const me = useMe();
  const router = useRouter();
  const [name, setName] = useState(me.display_name);
  const [theme, setTheme] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [study, setStudy] = useState<Draft>({ level: me.level, group_name: me.group_name, subject_ids: me.subject_ids, daily_target: me.daily_target, exam_date: me.exam_date, avatar: me.avatar });
  const [stats, setStats] = useState<{ total_answered: number; total_correct: number; total_checked: number; total_seconds: number; study_days: number } | null>(null);
  const [password, setPassword] = useState("");
  const [word, setWord] = useState("");
  const [account, setAccount] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => { rpc<NonNullable<typeof stats>>("my_dashboard").then(setStats, () => {}); }, []);
  const [shuffle, setShuffle] = useState(false);
  const [saveData, setSaveData] = useState(false);
  useEffect(() => { setSaveData(lowData()); }, []);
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
      <InstallCard always />
      <form className="card space-y-2" onSubmit={async (e) => {
        e.preventDefault();
        const { error } = await supabase.from("profiles").update({ display_name: name.trim(), ...study }).eq("id", me.id);
        setMsg(error ? { ok: false, text: error.message } : { ok: true, text: "Profile saved." });
      }}>
        <label className="block">Display name<input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required /></label>
        <ProfileFields value={study} onChange={(v) => { setStudy(v); setMsg(null); }} />
        {msg && <p className={msg.ok ? "success" : "error"} role="status">{msg.text}</p>}
        <button className="btn btn-primary w-full">Save profile</button>
      </form>
      {stats && (
        <section className="card">
          <h2 className="font-semibold">My numbers</h2>
          <p>{stats.total_answered} answered · {stats.total_checked ? Math.round((100 * stats.total_correct) / stats.total_checked) : 0}% correct</p>
          <p className="muted">{studyTime(stats.total_seconds)} on questions across {stats.study_days} {stats.study_days === 1 ? "day" : "days"}</p>
        </section>
      )}
      <Link href="/rewards" className="btn w-full">🏆 Level, badges and style</Link>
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
      <label className="card flex items-center gap-3 cursor-pointer">
        <input type="checkbox" checked={saveData} onChange={(e) => { setSaveData(e.target.checked); try { localStorage.setItem("lowData", e.target.checked ? "1" : "0"); } catch {} }} />
        <span>Low data mode<span className="muted block">Pictures load only when you tap them. Saved on this device.</span></span>
      </label>
      <Link href="/offline" className="btn w-full">Offline practice</Link>
      {can(me.role, "staff") && (
        <button className="btn w-full" onClick={() => { rememberSpace("admin"); router.push("/admin"); }}>⇄ Switch to Admin panel</button>
      )}
      <details className="card">
        <summary className="cursor-pointer min-h-11 content-center font-semibold">Account</summary>
        <div className="space-y-3">
          <form className="space-y-2" onSubmit={async (e) => {
            e.preventDefault();
            const { error } = await supabase.auth.updateUser({ password });
            setAccount(error ? { ok: false, text: error.message } : { ok: true, text: "Password changed." });
            if (!error) setPassword("");
          }}>
            <label className="block">New password<input className="input" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
            <button className="btn">Change password</button>
          </form>
          <button className="btn w-full" onClick={async () => {
            try {
              const url = URL.createObjectURL(new Blob([JSON.stringify({ ...(await rpc<object>("my_export")), progression: await rpc("my_progression") }, null, 2)], { type: "application/json" }));
              Object.assign(document.createElement("a"), { href: url, download: "trivuz my data.json" }).click();
              URL.revokeObjectURL(url);
            } catch (e) {
              setAccount({ ok: false, text: (e as Error).message });
            }
          }}>Download my data</button>
          {me.role === "student" && (
            <form className="space-y-2 border-t pt-3" style={{ borderColor: "var(--line)" }} onSubmit={async (e) => {
              e.preventDefault();
              try {
                await rpc("delete_my_account", { p_confirm: word });
                await signOut({ scope: "local" });
                router.replace("/login");
              } catch (err) {
                setAccount({ ok: false, text: (err as Error).message });
              }
            }}>
              <p className="muted">Deleting your account removes your tests, bookmarks and notes for good.</p>
              <label className="block">Type DELETE to confirm<input className="input" value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" /></label>
              <button className="btn w-full error" disabled={word !== "DELETE"}>Delete my account</button>
            </form>
          )}
          {account && <p className={account.ok ? "success" : "error"} role="status">{account.text}</p>}
        </div>
      </details>
      <button className="btn w-full" onClick={async () => { await signOut(); router.replace("/login"); }}>Log out</button>
    </>
  );
}

export default function Page() {
  return <Shell><Me /></Shell>;
}
