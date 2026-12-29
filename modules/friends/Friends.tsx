/* eslint-disable @next/next/no-img-element */
"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import Shell from "@/shell/Shell";
import Art from "@/ui/Art";
import Link from "next/link";
import { Glyph, Hero, PATHS, Retry } from "@/modules/play/parts";
import { useRoomSettings } from "@/modules/play/settings";
import Avatar from "@/ui/Avatar";
import Icon from "@/ui/Icon";
import RankEmblem from "@/ui/RankEmblem";
import Skeleton from "@/ui/Skeleton";
import { FORMATS, PLACEMENTS, rankOf } from "@/lib/arena";
import { byRating, showId, type Card, type Head, type Social } from "@/lib/social";
import { rpc } from "@/lib/supabase";

const face = (c: { name: string; avatar?: string | null }) => ({ display_name: c.name, avatar: c.avatar ?? null, frame: null, accessory: null });

function Who({ c }: { c: Card }) {
  const rank = rankOf(c.rating, c.games);
  return (
    <>
      <Avatar me={face(c)} />
      <span className="flex-1 min-w-0 truncate">{c.name}<span className="muted block text-xs">{rank?.name ?? "Unranked"}{c.level && ` · ${c.level}`}</span></span>
      <RankEmblem rank={rank} size={32} />
    </>
  );
}

function Friend({ c, busy, challenge, act }: { c: Card; busy: boolean; challenge: () => void; act: (action: string, confirmText: string) => void }) {
  const [head, setHead] = useState<Head | null>(null);
  return (
    <details className="border-t pt-1" style={{ borderColor: "var(--line)" }} onToggle={(e) => { if (e.currentTarget.open && !head) rpc<Head>("friend_profile", { p_id: c.id }).then(setHead, () => {}); }}>
      <summary className="cursor-pointer min-h-11 flex items-center gap-3 py-1"><Who c={c} /></summary>
      <div className="space-y-2 pb-2">
        {head && (
          <div className="grid grid-cols-4 text-center">
            {[["Rating", head.games >= PLACEMENTS ? head.rating : "–"], ["Together", head.played], ["You won", head.won], ["You lost", head.lost]].map(([k, v]) => <div key={k}><div className="stat">{v}</div><div className="muted text-xs">{k}</div></div>)}
          </div>
        )}
        <button className="btn btn-primary w-full" disabled={busy} onClick={challenge}><Icon name="swords" /> Challenge</button>
        <div className="grid grid-cols-2 gap-2">
          <button className="btn btn-danger" disabled={busy} onClick={() => act("remove", `Remove ${c.name} from your friends?`)}>Remove</button>
          <button className="btn btn-danger" disabled={busy} onClick={() => act("block", `Block ${c.name}? You will not be able to add or challenge each other.`)}>Block</button>
        </div>
      </div>
    </details>
  );
}

function Friends() {
  const { fields, options, size } = useRoomSettings();
  const router = useRouter();
  const [data, setData] = useState<Social | null>(null);
  const [id, setId] = useState("");
  const [code, setCode] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => rpc<Social>("my_friends").then(setData, (e) => setError(e.message)), []);
  // New challenges and requests appear without reloading.
  useEffect(() => {
    load();
    const timer = setInterval(() => document.visibilityState === "visible" && load(), 10000);
    return () => clearInterval(timer);
  }, [load]);

  async function run(work: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    setNote("");
    try { await work(); } catch (e) { setError((e as Error).message); }
    await load();
    setBusy(false);
  }
  const respond = (pid: string, action: string) => run(() => rpc("friend_respond", { p_id: pid, p_action: action }));
  const act = (c: Card) => (action: string, text: string) => { if (confirm(text)) respond(c.id, action); };
  const open = (room: Promise<string>) => run(async () => router.push(`/arena/match?id=${await room}`));

  return (
    <div className="tp pl">
      <Hero title="Friends" text="Connect, learn and grow together!" art="trio"><i className="pl-plus" aria-hidden="true">+</i></Hero>
      {error && (data ? <p className="error" role="alert">{error}</p> : <Retry error={error} retry={() => { setError(""); load(); }} />)}
      {!data && !error && <Skeleton />}
      {data && (
        <>
          {data.invites.map((i) => (
            <section key={i.match_id} className="tp-card pl-stack tp-unread" role="status">
              <p><b>{i.name}</b> challenged you<span className="muted block">{FORMATS[i.format][0]} · {i.scope_name ?? "Mixed"} · {i.total} questions</span></p>
              <div className="grid grid-cols-2 gap-2">
                <button className="btn btn-primary" disabled={busy} onClick={() => open(rpc<string>("respond_invite", { p_match: i.match_id, p_accept: true }))}>Accept</button>
                <button className="btn" disabled={busy} onClick={() => run(() => rpc("respond_invite", { p_match: i.match_id, p_accept: false }))}>Decline</button>
              </div>
            </section>
          ))}

          <section className="tp-card pl-stack">
            <div className="pl-id">
              <span>Your player ID<b>{showId(data.player_id)}</b></span>
              <button type="button" className="pl-pill" onClick={() => navigator.clipboard?.writeText(showId(data.player_id)).then(() => setNote("ID copied"), () => {})}><Glyph d={PATHS.copy} size={16} /> Copy</button>
            </div>
            <form className="pl-add" onSubmit={(e) => { e.preventDefault(); run(async () => { const name = await rpc<string>("friend_request", { p_player_id: id }); setId(""); setNote(`Done: ${name}`); }); }}>
              <input className="uppercase" aria-label="Friend's player ID" placeholder="Friend's ID" value={id} onChange={(e) => setId(e.target.value)} maxLength={12} autoComplete="off" />
              <button className="pl-pill pl-solid" disabled={busy || id.replace(/[^a-z0-9]/gi, "").length !== 8}>Add</button>
            </form>
            {note && <p className="success" role="status">{note}</p>}
          </section>

          {!!data.incoming.length && (
            <section className="tp-card pl-stack">
              <h2 className="tp-h2">Friend requests</h2>
              {data.incoming.map((c) => (
                <div key={c.id} className="space-y-2">
                  <div className="flex items-center gap-3"><Who c={c} /></div>
                  <div className="grid grid-cols-3 gap-2">
                    <button className="btn btn-primary" disabled={busy} onClick={() => respond(c.id, "accept")}>Accept</button>
                    <button className="btn" disabled={busy} onClick={() => respond(c.id, "decline")}>Decline</button>
                    <button className="btn btn-danger" disabled={busy} onClick={() => act(c)("block", `Block ${c.name}?`)}>Block</button>
                  </div>
                </div>
              ))}
            </section>
          )}

          <section className="tp-card">
            <h2 className="tp-h2 pl-mark">Your friends <span className="tp-note">({data.friends.length})</span></h2>
            {!data.friends.length && <><Art kind="matches" /><p className="muted text-center">Share your ID with a friend, or add theirs.</p></>}
            {byRating(data.friends, PLACEMENTS).map((c) => <Friend key={c.id} c={c} busy={busy} act={act(c)} challenge={() => open(rpc<string>("create_room", { ...options(), p_size: 2, p_invite: c.id }))} />)}
          </section>

          <section className="tp-card pl-stack">
            <h2 className="tp-h2 pl-mark">Private room</h2>
            {fields}
            <button type="button" className="tp-cta" disabled={busy} onClick={() => open(rpc<string>("create_room", { ...options(), p_size: size }))}><Glyph d={PATHS.play} /> Create room</button>
            <form className="pl-add" onSubmit={(e) => { e.preventDefault(); open(rpc<string>("join_room", { p_code: code })); }}>
              <input className="uppercase" aria-label="Room code" placeholder="Room code" value={code} onChange={(e) => setCode(e.target.value)} maxLength={8} autoComplete="off" />
              <button className="pl-pill" disabled={busy || code.trim().length < 6}>Join</button>
            </form>
          </section>

          <Link href="/room" className="pl-banner">
            <span><b>Private Room</b>Play privately with your friends!</span>
            <img src="/play/shield-lock.webp" alt="" />
          </Link>

          {(!!data.outgoing.length || !!data.blocked.length) && (
            <details className="tp-card">
              <summary className="cursor-pointer min-h-11 content-center font-semibold">Sent requests and blocked</summary>
              {data.outgoing.map((c) => <p key={c.id} className="flex items-center justify-between gap-3 py-1"><span>{c.name}<span className="muted block text-xs">Request sent</span></span><button className="btn" disabled={busy} onClick={() => respond(c.id, "cancel")}>Cancel</button></p>)}
              {data.blocked.map((c) => <p key={c.id} className="flex items-center justify-between gap-3 py-1"><span>{c.name}<span className="muted block text-xs">Blocked</span></span><button className="btn" disabled={busy} onClick={() => respond(c.id, "unblock")}>Unblock</button></p>)}
            </details>
          )}

          <label className="tp-card tp-push">
            <input type="checkbox" checked={data.open} disabled={busy} onChange={(e) => run(() => rpc("set_friend_requests", { p_open: e.target.checked }))} />
            <span>Allow friend requests<span className="muted block">Only someone who has your ID can ask. Friends see your name, picture, class and match rank.</span></span>
          </label>
        </>
      )}
    </div>
  );
}

export default function Page() {
  return <Shell><Friends /></Shell>;
}
