"use client";
import Icon from "@/ui/Icon";
import Link from "next/link";
import ProblemForm from "@/ui/ProblemForm";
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
import Avatar from "@/ui/Avatar";
import Appearance from "@/ui/Appearance";
import Showcase from "@/ui/Showcase";
import Tabs from "@/ui/Tabs";
import ProfileHeader from "@/ui/ProfileHeader";
import CompeteRecord from "@/ui/CompeteRecord";
import ConsentFields, { type Consent } from "@/ui/ConsentFields";
import { photoPath, removePhoto, savePhoto } from "@/lib/photo";

const TABS = ["Overview", "Competitive", "Settings"] as const;
const THEMES = [["light", "Light"], ["dark", "Dark"], ["amoled", "AMOLED"]] as const;

function Me() {
  const me = useMe();
  const router = useRouter();
  const [name, setName] = useState(me.display_name);
  const [theme, setTheme] = useState("");
  const [tab, setTab] = useState<(typeof TABS)[number]>("Overview");
  useEffect(() => { const t = new URLSearchParams(location.search).get("tab") as (typeof TABS)[number]; if (TABS.includes(t)) setTab(t); }, []);
  const show = (t: (typeof TABS)[number]) => { setTab(t); history.replaceState(null, "", `/me?tab=${t}`); };
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [study, setStudy] = useState<Draft>({ level: me.level, group_name: me.group_name, subject_ids: me.subject_ids, daily_target: me.daily_target, exam_date: me.exam_date, avatar: me.avatar, optional_subject_id: me.optional_subject_id, weekly_target: me.weekly_target });
  const [stats, setStats] = useState<{ total_answered: number; total_correct: number; total_checked: number; total_seconds: number; study_days: number } | null>(null);
  const [password, setPassword] = useState("");
  const [word, setWord] = useState("");
  const [account, setAccount] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => { rpc<NonNullable<typeof stats>>("my_dashboard").then(setStats, () => {}); }, []);
  const [photo, setPhoto] = useState(me.photo_path);
  const [photoMsg, setPhotoMsg] = useState("");
  const [privacy, setPrivacy] = useState({ leaderboard: me.leaderboard, show_avatar: me.show_avatar });
  const [consent, setConsent] = useState<Consent>({ consent_by: me.consent_by, guardian_name: me.guardian_name });
  const [consentMsg, setConsentMsg] = useState("");
  const [email, setEmail] = useState<{ address: string; confirmed: boolean } | null>(null);
  useEffect(() => { supabase.auth.getUser().then(({ data: { user } }) => user?.email && setEmail({ address: user.email, confirmed: !!user.email_confirmed_at })); }, []);
  async function setPrivate(patch: Partial<typeof privacy>) {
    const { error } = await supabase.from("profiles").update(patch).eq("id", me.id);
    if (error) setMsg({ ok: false, text: error.message });
    else setPrivacy((p) => ({ ...p, ...patch }));
  }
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
      <h1 className="wide-main text-2xl font-bold">My Space</h1>
      <ProfileHeader name={name} photo={photo} />
      <Tabs tabs={TABS} value={tab} onChange={show} label="Profile sections" />
      {tab === "Competitive" && <CompeteRecord />}
      {tab === "Overview" && (<div className="split"><div className="col">
      {stats && (
        <section className="card">
          <h2 className="font-semibold">My numbers</h2>
          <p>{stats.total_answered} answered · {stats.total_checked ? Math.round((100 * stats.total_correct) / stats.total_checked) : 0}% correct</p>
          <p className="muted">{studyTime(stats.total_seconds)} on questions across {stats.study_days} {stats.study_days === 1 ? "day" : "days"}</p>
        </section>
      )}
      <Showcase />
      </div><div className="col">
      <nav className="grid grid-cols-2 gap-2" aria-label="My Space">
        {([["/notes", "Notes and formulas", "book"], ["/revise/notebook", "Mistake notebook", "note"], ["/history", "Test history", "clock"], ["/exams", "My exams", "pencil"], ["/rewards", "Badges and rewards", "medal"], ["/friends", "Friends", "swords"], ["/offline", "Offline practice", "download"], ["/inbox", "Notifications", "bell"]] as const).map(([href, label, icon]) => (
          <Link key={href} href={href} className="btn !px-2 text-center"><Icon name={icon} />{label}</Link>
        ))}
      </nav>
      <InstallCard always />
      {can(me.role, "staff") && (
        <button className="btn w-full" onClick={() => { rememberSpace("admin"); router.push("/admin"); }}>Switch to Admin panel</button>
      )}
      </div></div>)}
      {tab === "Settings" && (<div className="split"><div className="col">
      <section className="card flex items-center gap-3">
        <Avatar me={{ display_name: me.display_name, avatar: me.avatar, frame: me.frame, accessory: me.accessory, photo_path: photo }} large />
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex flex-wrap gap-2">
            <label className="btn cursor-pointer">{photo ? "Change photo" : "Add photo"}
              <input type="file" accept="image/*" className="sr-only" onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                setPhotoMsg("Saving…");
                try { await savePhoto(me.id, file); setPhoto(photoPath(me.id)); setPhotoMsg("Photo saved."); } catch (err) { setPhotoMsg((err as Error).message); }
              }} />
            </label>
            {photo && <button className="btn" onClick={async () => {
              try { await removePhoto(me.id); setPhoto(null); setPhotoMsg("Photo removed."); } catch (err) { setPhotoMsg((err as Error).message); }
            }}>Remove</button>}
          </div>
          <p className="muted text-sm" role="status">{photoMsg || "Only you can see your photo. Others see your chosen picture."}</p>
        </div>
      </section>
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
      <section className="card space-y-1">
        <h2 className="font-semibold">Privacy</h2>
        {me.role === "student" && (
          <label className="flex items-center gap-3 min-h-11 cursor-pointer">
            <input type="checkbox" checked={privacy.leaderboard} onChange={(e) => setPrivate({ leaderboard: e.target.checked })} />
            <span>Show me on the leaderboard and by name in the Arena</span>
          </label>
        )}
        <label className="flex items-center gap-3 min-h-11 cursor-pointer">
          <input type="checkbox" checked={privacy.show_avatar} onChange={(e) => setPrivate({ show_avatar: e.target.checked })} />
          <span>Let other players see my chosen picture</span>
        </label>
        <p className="muted text-sm">Your email, answers, notes and photo are never shown to other players. If you join a tournament, your display name is listed there.</p>
      </section>
      <form className="card space-y-2" onSubmit={async (e) => {
        e.preventDefault();
        const { error } = await supabase.from("profiles").update(consent).eq("id", me.id);
        setConsentMsg(error ? error.message : "Saved.");
      }}>
        <ConsentFields value={consent} onChange={(v) => { setConsent(v); setConsentMsg(""); }} />
        {me.consent_at && <p className="muted text-sm">Recorded on {new Date(me.consent_at).toLocaleDateString()}</p>}
        {consentMsg && <p role="status">{consentMsg}</p>}
        <button className="btn">Save consent</button>
      </form>
      </div><div className="col">
      <section className="card space-y-2">
        <h2 className="font-semibold">Theme</h2>
        <div className="flex gap-2">
          {THEMES.map(([v, l]) => <button key={v} className={`btn flex-1 ${theme === v ? "chip-on" : ""}`} aria-pressed={theme === v} onClick={() => choose(v)}>{l}</button>)}
        </div>
      </section>
      <Appearance />
      <label className="card flex items-center gap-3 cursor-pointer">
        <input type="checkbox" checked={shuffle} onChange={(e) => { setShuffle(e.target.checked); try { localStorage.setItem("shuffle", e.target.checked ? "1" : "0"); } catch {} }} />
        <span>Shuffle answer options<span className="muted block">Saved on this device.</span></span>
      </label>
      <label className="card flex items-center gap-3 cursor-pointer">
        <input type="checkbox" checked={saveData} onChange={(e) => { setSaveData(e.target.checked); try { localStorage.setItem("lowData", e.target.checked ? "1" : "0"); } catch {} }} />
        <span>Low data mode<span className="muted block">Pictures load only when you tap them. Saved on this device.</span></span>
      </label>
      <ProblemForm />
      <details className="card">
        <summary className="cursor-pointer min-h-11 content-center font-semibold">Account</summary>
        <div className="space-y-3">
          {email && (
            <div>
              <p className="break-all">{email.address} {email.confirmed ? <span className="success">✓ confirmed</span> : <span className="error">not confirmed</span>}</p>
              {!email.confirmed && <button className="btn" onClick={async () => {
                const { error } = await supabase.auth.resend({ type: "signup", email: email.address });
                setAccount(error ? { ok: false, text: error.message } : { ok: true, text: "Confirmation email sent." });
              }}>Send confirmation email again</button>}
            </div>
          )}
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
                if (photo) await removePhoto(me.id);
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
      </div></div>)}
      <button className="btn w-full" onClick={async () => { await signOut(); router.replace("/login"); }}>Log out</button>
    </>
  );
}

export default function Page() {
  return <Shell><Me /></Shell>;
}
