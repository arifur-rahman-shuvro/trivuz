/* eslint-disable @next/next/no-img-element */
"use client";
import Icon from "@/ui/Icon";
import { Glyph, PATHS } from "@/modules/play/parts";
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
import Appearance, { Toggle } from "@/ui/Appearance";
import Showcase from "@/ui/Showcase";
import Tabs from "@/ui/Tabs";
import ProfileHeader from "@/ui/ProfileHeader";
import CompeteRecord from "@/ui/CompeteRecord";
import ConsentFields, { type Consent } from "@/ui/ConsentFields";
import { photoPath, removePhoto, savePhoto } from "@/lib/photo";

const TABS = ["Overview", "Competitive", "Settings"] as const;
const THEMES = [["light", "Light", PATHS.sun], ["dark", "Dark", PATHS.moon], ["amoled", "AMOLED", PATHS.phone]] as const;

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
  const [reveal, setReveal] = useState(false);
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
    <div className="tp ms">
      <header className="tp-hero ms-hero">
        <div>
          <h1>My Space</h1>
          <p>Your learning journey, all in one place!</p>
          <span className="tp-swoosh" aria-hidden="true" />
        </div>
        <img className="tp-art" src="/myspace/hero.webp" alt="" width={230} height={190} />
      </header>
      <ProfileHeader name={name} photo={photo} />
      <Tabs tabs={TABS} value={tab} onChange={show} label="Profile sections" />
      {tab === "Competitive" && <CompeteRecord />}
      {tab === "Overview" && (<>
      {stats && (
        <section className="tp-card">
          <div className="ms-head"><h2>My numbers</h2><Link href="/progress" className="ms-more">View details <Glyph d={PATHS.arrow} size={15} /></Link></div>
          <div className="ms-two">
            <p><img src="/myspace/i-check.webp" alt="" width={54} height={54} /><span><b>{stats.total_answered}</b>Questions answered</span></p>
            <p><img src="/myspace/i-target.webp" alt="" width={54} height={54} /><span><b>{stats.total_checked ? Math.round((100 * stats.total_correct) / stats.total_checked) : 0}%</b>Accuracy</span></p>
          </div>
          <p className="tp-note">{studyTime(stats.total_seconds)} on questions across {stats.study_days} {stats.study_days === 1 ? "day" : "days"}</p>
        </section>
      )}
      <Showcase />
      <nav className="ms-links" aria-label="My Space">
        {([["/notes", "Notes and formulas", "book"], ["/revise/notebook", "Mistake notebook", "note"], ["/history", "Test history", "clock"], ["/exams", "My exams", "pencil"], ["/rewards", "Badges and rewards", "medal"], ["/friends", "Friends", "swords"], ["/offline", "Offline practice", "download"], ["/inbox", "Notifications", "bell"]] as const).map(([href, label, icon]) => (
          <Link key={href} href={href}><Icon name={icon} size={22} /><span>{label}</span></Link>
        ))}
      </nav>
      <InstallCard always />
      {can(me.role, "staff") && (
        <button type="button" className="ms-wide" onClick={() => { rememberSpace("admin"); router.push("/admin"); }}><Glyph d={PATHS.gear} /> Switch to Admin panel</button>
      )}
      </>)}
      {tab === "Settings" && (<>
      <section className="tp-card ms-photo">
        <Avatar me={{ display_name: me.display_name, avatar: me.avatar, frame: me.frame, accessory: me.accessory, photo_path: photo }} large />
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex flex-wrap gap-2">
            <label className="ms-pill"><Glyph d={PATHS.camera} /> {photo ? "Change photo" : "Add photo"}
              <input type="file" accept="image/*" className="sr-only" onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                setPhotoMsg("Saving…");
                try { await savePhoto(me.id, file); setPhoto(photoPath(me.id)); setPhotoMsg("Photo saved."); } catch (err) { setPhotoMsg((err as Error).message); }
              }} />
            </label>
            {photo && <button type="button" className="ms-pill" onClick={async () => {
              try { await removePhoto(me.id); setPhoto(null); setPhotoMsg("Photo removed."); } catch (err) { setPhotoMsg((err as Error).message); }
            }}>Remove</button>}
          </div>
          <p className="tp-note" role="status">{photoMsg || "Only you can see your photo. Others see your chosen picture."}</p>
        </div>
      </section>
      <form className="tp-card ms-form space-y-3" onSubmit={async (e) => {
        e.preventDefault();
        const { error } = await supabase.from("profiles").update({ display_name: name.trim(), ...study }).eq("id", me.id);
        setMsg(error ? { ok: false, text: error.message } : { ok: true, text: "Profile saved." });
      }}>
        <label className="block">Display name<input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required /></label>
        <ProfileFields value={study} onChange={(v) => { setStudy(v); setMsg(null); }} />
        {msg && <p className={msg.ok ? "success" : "error"} role="status">{msg.text}</p>}
        <button className="tp-cta"><Glyph d={PATHS.save} /> Save profile</button>
      </form>
      <section className="tp-card space-y-1">
        <h2><Glyph d={PATHS.lock} /> Privacy</h2>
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
        <p className="tp-note">Your email, answers, notes and photo are never shown to other players. If you join a tournament, your display name is listed there.</p>
      </section>
      <form className="tp-card ms-consent space-y-2" onSubmit={async (e) => {
        e.preventDefault();
        const { error } = await supabase.from("profiles").update(consent).eq("id", me.id);
        setConsentMsg(error ? error.message : "Saved.");
      }}>
        <img src="/myspace/consent.webp" alt="" width={120} height={130} loading="lazy" />
        <ConsentFields value={consent} onChange={(v) => { setConsent(v); setConsentMsg(""); }} />
        {me.consent_at && <p className="tp-note">Recorded on {new Date(me.consent_at).toLocaleDateString()}</p>}
        {consentMsg && <p role="status">{consentMsg}</p>}
        <button className="ms-pill">Save consent</button>
      </form>
      <section className="tp-card">
        <h2>Theme</h2>
        <div className="ms-seg">
          {THEMES.map(([v, l, d]) => <button key={v} type="button" aria-pressed={theme === v} onClick={() => choose(v)}><Glyph d={d} /> {l}</button>)}
        </div>
      </section>
      <Appearance />
      <Toggle art="set-shuffle" label="Shuffle answer options" note="Saved on this device." checked={shuffle} onChange={(on) => { setShuffle(on); try { localStorage.setItem("shuffle", on ? "1" : "0"); } catch {} }} />
      <Toggle art="set-data" label="Low data mode" note="Pictures load only when you tap them. Saved on this device." checked={saveData} onChange={(on) => { setSaveData(on); try { localStorage.setItem("lowData", on ? "1" : "0"); } catch {} }} />
      <ProblemForm />
      <details className="tp-card ms-fold">
        <summary>Account<img src="/myspace/i-account.webp" alt="" width={32} height={37} /></summary>
        <div className="space-y-3">
          {email && (
            <div>
              <p className="ms-email"><span>{email.address}</span> <em data-ok={email.confirmed || undefined}>{email.confirmed ? "✓ Confirmed" : "Not confirmed"}</em></p>
              {!email.confirmed && <button type="button" className="ms-pill" onClick={async () => {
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
            <label className="block" htmlFor="ms-password">New password</label>
            <div className="ms-pass">
              <input id="ms-password" className="input" type={reveal ? "text" : "password"} autoComplete="new-password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
              <button type="button" aria-label="Show password" aria-pressed={reveal} onClick={() => setReveal(!reveal)}><Glyph d={PATHS.eye} size={20} /></button>
            </div>
            <button className="ms-pill">Change password</button>
          </form>
          <button type="button" className="ms-wide" onClick={async () => {
            try {
              const url = URL.createObjectURL(new Blob([JSON.stringify({ ...(await rpc<object>("my_export")), progression: await rpc("my_progression") }, null, 2)], { type: "application/json" }));
              Object.assign(document.createElement("a"), { href: url, download: "trivuz my data.json" }).click();
              URL.revokeObjectURL(url);
            } catch (e) {
              setAccount({ ok: false, text: (e as Error).message });
            }
          }}><Glyph d={PATHS.download} /> Download my data</button>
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
              <p className="tp-note">Deleting your account removes your tests, bookmarks and notes for good.</p>
              <label className="block">Type DELETE to confirm<input className="input" value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" /></label>
              <button className="ms-wide ms-danger" disabled={word !== "DELETE"}>Delete my account</button>
            </form>
          )}
          {account && <p className={account.ok ? "success" : "error"} role="status">{account.text}</p>}
        </div>
      </details>
      </>)}
      <button type="button" className="ms-wide" onClick={async () => { await signOut(); router.replace("/login"); }}><Glyph d={PATHS.logout} /> Log out</button>
    </div>
  );
}

export default function Page() {
  return <Shell><Me /></Shell>;
}
