"use client";
import { useEffect, useState } from "react";
import Avatar from "./Avatar";
import Icon from "./Icon";
import type { Match } from "@/lib/arena";
import type { Social } from "@/lib/social";
import { rpc } from "@/lib/supabase";

/** A private room before the match: the code, who is here, who is ready, and friends to invite. */
export default function RoomLobby({ m, refresh, leave }: { m: Match; refresh: () => void; leave: () => void }) {
  const [social, setSocial] = useState<Social | null>(null);
  const [asked, setAsked] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => { rpc<Social>("my_friends").then(setSocial, () => {}); }, []);
  const mine = m.players.find((p) => p.me);
  const call = async (name: string, args: Record<string, unknown>) => {
    setError("");
    try { await rpc(name, args); refresh(); return true; } catch (e) { setError((e as Error).message); return false; }
  };
  return (
    <>
      <section className="card text-center space-y-2">
        <p className="muted">Room code</p>
        <p className="text-4xl font-bold font-mono tracking-widest">{m.code}</p>
        <button className="btn" onClick={() => navigator.clipboard?.writeText(m.code ?? "").then(() => setCopied(true), () => {})}>{copied ? <><Icon name="check" /> Copied</> : "Copy code"}</button>
        <p className="muted">{m.total} questions. Starts when at least two players are here and everyone is ready.</p>
      </section>
      <ul className="card" aria-label="Players">
        {m.players.map((p, i) => (
          <li key={i} className="flex items-center gap-3 py-1">
            <Avatar me={{ display_name: p.name, avatar: p.avatar, frame: null, accessory: null }} />
            <span className="flex-1 min-w-0 truncate">{p.name}{p.me && " (you)"}</span>
            <span className={`badge ${p.ready ? "badge-ok" : ""}`}>{p.ready ? "Ready" : "Not ready"}</span>
          </li>
        ))}
        {Array.from({ length: Math.max(0, m.size - m.players.length) }, (_, i) => <li key={`free${i}`} className="muted min-h-11 content-center">Free place</li>)}
      </ul>
      {error && <p className="error" role="alert">{error}</p>}
      <button className={`btn w-full ${mine?.ready ? "" : "btn-primary"}`} onClick={() => call("room_ready", { p_match: m.id, p_ready: !mine?.ready })}>{mine?.ready ? "Not ready yet" : "I'm ready"}</button>
      {!!social?.friends.length && m.players.length < m.size && (
        <details className="card">
          <summary className="cursor-pointer min-h-11 content-center font-semibold">Invite a friend</summary>
          {social.friends.map((f) => (
            <p key={f.id} className="flex items-center justify-between gap-3 py-1">
              <span className="truncate">{f.name}</span>
              <button className="btn" disabled={asked.includes(f.id)} onClick={async () => { if (await call("room_invite", { p_match: m.id, p_friend: f.id })) setAsked((a) => [...a, f.id]); }}>{asked.includes(f.id) ? "Invited" : "Invite"}</button>
            </p>
          ))}
        </details>
      )}
      <button className="btn w-full" onClick={leave}>{m.hosting ? "Close room" : "Leave room"}</button>
    </>
  );
}
