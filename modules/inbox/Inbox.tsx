"use client";
import Skeleton from "@/ui/Skeleton";
import Link from "next/link";
import { useEffect, useState } from "react";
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
    <>
      <h1 className="text-2xl font-bold">Notifications</h1>
      {error && <p className="error" role="alert">{error}</p>}
      <PushToggle />
      {!data && !error && <Skeleton />}
      {data && !data.items.length && <p className="card empty">Nothing new.</p>}
      {data?.items.map((n) => (
        <Link key={n.id} href={n.href} className={`card block ${n.read ? "" : "chip-on"}`}>
          <b>{n.title}</b>{n.body && <p>{n.body}</p>}<p className="muted text-xs">{new Date(n.created_at).toLocaleString()}</p>
        </Link>
      ))}
      <details className="card">
        <summary className="cursor-pointer min-h-11 content-center font-semibold">Settings</summary>
        {Object.entries(KINDS).map(([k, label]) => (
          <label key={k} className="flex items-center gap-2 min-h-11">
            <input type="checkbox" checked={!off.includes(k)} onChange={(e) => save({ ...prefs, off: e.target.checked ? off.filter((x) => x !== k) : [...off, k] })} />{label}
          </label>
        ))}
        {hours("Send study reminders from", prefs.hour ?? 18, "hour")}
        <div className="grid grid-cols-2 gap-2">
          {hours("Quiet from", prefs.quiet_from, "quiet_from", "Off")}
          {hours("Quiet until", prefs.quiet_to, "quiet_to", "Off")}
        </div>
        <p className="muted text-xs mt-2">Times are Bangladesh time. In quiet hours the bell stays silent and no push is sent.</p>
      </details>
    </>
  );
}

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
  if (!supported) return <p className="card muted">This browser cannot receive push notifications. On iPhone, add the site to your Home Screen first, then open it from there.</p>;
  return (
    <div className="card">
      <label className="flex items-center gap-3 min-h-11 cursor-pointer">
        <input type="checkbox" checked={on} disabled={busy} onChange={async (e) => {
          const want = e.target.checked;
          setBusy(true);
          setError("");
          try { await (want ? enablePush() : disablePush()); setOn(want); } catch (err) { setError((err as Error).message); }
          setBusy(false);
        }} />
        <span>Push on this device<span className="muted block">Reminders arrive even when the app is closed. Checked every 30 minutes.</span></span>
      </label>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}

export default function Page() {
  return <Shell><Inbox /></Shell>;
}
