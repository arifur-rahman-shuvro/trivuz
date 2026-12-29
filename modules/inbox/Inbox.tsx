"use client";
import Skeleton from "@/ui/Skeleton";
import Link from "next/link";
import { useEffect, useState } from "react";
import Icon from "@/ui/Icon";
import Shell, { useMe } from "@/shell/Shell";
import { rpc, supabase } from "@/lib/supabase";
import { KINDS, type Inbox as Data, type Notify } from "@/lib/notify";
import { disablePush, enablePush, pushEnabled, pushSupported } from "@/lib/push";

function Inbox() {
  const me = useMe();
  const [data, setData] = useState<Data | null>(null);
  const [prefs, setPrefs] = useState<Notify>(me.notify ?? {});
  const [error, setError] = useState("");
  useEffect(() => {
    rpc<Data>("my_notifications").then((d) => { setData(d); if (d.unread) rpc("read_notifications").catch(() => {}); }, (e) => setError(e.message));
  }, []);

  async function save(next: Notify) {
    const { error } = await supabase.from("profiles").update({ notify: next }).eq("id", me.id);
    setError(error?.message ?? "");
    if (!error) setPrefs(next);
  }
  const off = prefs.off ?? [];
  const hours = (label: string, value: number | undefined, key: "hour" | "quiet_from" | "quiet_to", none?: string) => (
    <label className="block">{label}
      <select className="input" value={value ?? ""} onChange={(e) => save({ ...prefs, [key]: e.target.value === "" ? undefined : Number(e.target.value) })}>
        {none && <option value="">{none}</option>}
        {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{`${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`}</option>)}
      </select>
    </label>
  );

  return (
    <div className="tp">
      <header className="tp-hero tp-bellhero">
        <div>
          <h1>Notifications</h1>
          <p>Stay updated with your activities and achievements!</p>
          <span className="tp-swoosh" aria-hidden="true" />
        </div>
        <img className="tp-art" src="/three/notif-hero.webp" alt="" width="720" height="478" />
      </header>
      {error && <p className="error" role="alert">{error}</p>}
      <PushToggle />
      {!data && !error && <Skeleton />}
      {data && !data.items.length && <p className="tp-card">Nothing new.</p>}
      {data?.items.map((n) => (
        <Link key={n.id} href={n.href} className={`tp-card tp-item ${n.read ? "" : "tp-unread"}`}>
          <span className="tp-thumb"><img src={ART[n.kind] ?? "/three/announce.webp"} alt="" width="64" height="64" /></span>
          <span className="tp-text">
            <b>{n.title}</b>{!n.read && <span className="sr-only"> (new)</span>}
            {n.body && <span>{n.body}</span>}
            <small><Icon name="calendar" size={14} />{new Date(n.created_at).toLocaleString()}</small>
          </span>
          <span className="tp-go" aria-hidden="true"><Chevron /></span>
        </Link>
      ))}
      <details className="tp-card tp-settings">
        <summary>
          <img src="/practice/i-gear.webp" alt="" width="30" height="30" />Settings
          <span className="tp-go" aria-hidden="true"><Chevron /></span>
        </summary>
        <div className="tp-body">
          {Object.entries(KINDS).map(([k, label]) => (
            <label key={k} className="tp-check">
              <input type="checkbox" checked={!off.includes(k)} onChange={(e) => save({ ...prefs, off: e.target.checked ? off.filter((x) => x !== k) : [...off, k] })} />{label}
            </label>
          ))}
          {hours("Send study reminders from", prefs.hour ?? 18, "hour")}
          <div className="grid grid-cols-2 gap-2">
            {hours("Quiet from", prefs.quiet_from, "quiet_from", "Off")}
            {hours("Quiet until", prefs.quiet_to, "quiet_to", "Off")}
          </div>
          <p className="tp-note">Times are Bangladesh time. In quiet hours the bell stays silent and no push is sent.</p>
        </div>
      </details>
    </div>
  );
}

const Chevron = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m9 6 6 6-6 6" /></svg>;

/** A picture for each kind of notification; anything new falls back to the megaphone. */
const ART: Record<string, string> = {
  test: "/progress/clipboard-clock.webp", exam: "/progress/clipboard-clock.webp", revision: "/three/sync.webp", mission: "/practice/trophy.webp",
  schedule: "/progress/calendar-clock.webp", study: "/home/open-book.webp", streak: "/compete/flame.webp", badge: "/home/level-emblem.webp", level: "/home/level-emblem.webp",
  result: "/progress/hero-analysis.webp", friend: "/compete/friends.webp", challenge: "/compete/swords.webp", tournament: "/compete/shield.webp", announce: "/three/announce.webp",
};

function PushToggle() {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    setSupported(pushSupported());
    pushEnabled().then(setOn, () => {});
  }, []);
  if (supported === null) return null;
  if (!supported) return <p className="tp-card">This browser cannot receive push notifications. On iPhone, add the site to your Home Screen first, then open it from there.</p>;
  return (
    <div className="tp-card">
      <label className="tp-push">
        <input type="checkbox" checked={on} disabled={busy} onChange={async (e) => {
          const want = e.target.checked;
          setBusy(true);
          setError("");
          try { await (want ? enablePush() : disablePush()); setOn(want); } catch (err) { setError((err as Error).message); }
          setBusy(false);
        }} />
        <span>Push on this device<span>Reminders arrive even when the app is closed. Checked every 30 minutes.</span></span>
      </label>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}

export default function Page() {
  return <Shell><Inbox /></Shell>;
}
