"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import Shell, { useMe } from "@/shell/Shell";
import Art from "@/ui/Art";
import Avatar from "@/ui/Avatar";
import Icon from "@/ui/Icon";
import RankEmblem from "@/ui/RankEmblem";
import Skeleton from "@/ui/Skeleton";
import { FORMATS, PLACEMENTS, rankOf, type Format } from "@/lib/arena";
import { chapterLabel, loadTree, type Subject } from "@/lib/curriculum";
import { byRating, showId, type Card, type Head, type Social } from "@/lib/social";
import { rpc } from "@/lib/supabase";

const face = (c: { name: string; avatar?: string | null }) => ({ display_name: c.name, avatar: c.avatar ?? null, frame: null, accessory: null });
const ROOM_FORMATS: Format[] = ["standard", "speed", "accuracy", "mixed"];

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
  const me = useMe();
  const router = useRouter();
  const [data, setData] = useState<Social | null>(null);
  const [tree, setTree] = useState<Subject[]>([]);
  const [id, setId] = useState("");
  const [code, setCode] = useState("");
  const [format, setFormat] = useState<Format>("standard");
  const [total, setTotal] = useState(10);
  const [size, setSize] = useState(2);
  const [subject, setSubject] = useState("");
  const [chapter, setChapter] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => rpc<Social>("my_friends").then(setData, (e) => setError(e.message)), []);
  // New challenges and requests appear without reloading.
  useEffect(() => {
    load();
    loadTree().then(setTree, () => {});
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
  const scope = chapter || subject || null;
  const options = () => ({ p_format: format, p_kind: chapter ? "chapter" : subject ? "subject" : "mixed", p_scope: scope, p_total: total });
  const open = (room: Promise<string>) => run(async () => router.push(`/arena/match?id=${await room}`));
  const subjects = tree.filter((s) => !me.level || s.level === me.level);
  const picked = subjects.find((s) => s.id === subject);

  return (
    <>
      <h1 className="text-2xl font-bold">Friends</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {note && <p className="success" role="status">{note}</p>}
      {!data && !error && <Skeleton />}
      {data && (
        <>
          {data.invites.map((i) => (
            <section key={i.match_id} className="card card-hero space-y-2" role="status">
              <p><b>{i.name}</b> challenged you<span className="muted block">{FORMATS[i.format][0]} · {i.scope_name ?? "Mixed"} · {i.total} questions</span></p>
              <div className="grid grid-cols-2 gap-2">
                <button className="btn btn-primary" disabled={busy} onClick={() => open(rpc<string>("respond_invite", { p_match: i.match_id, p_accept: true }))}>Accept</button>
                <button className="btn" disabled={busy} onClick={() => run(() => rpc("respond_invite", { p_match: i.match_id, p_accept: false }))}>Decline</button>
              </div>
            </section>
          ))}

          <section className="card space-y-2">
            <p className="flex items-center justify-between gap-3">
              <span>Your player ID<b className="block text-xl font-mono tracking-widest">{showId(data.player_id)}</b></span>
              <button className="btn" onClick={() => navigator.clipboard?.writeText(showId(data.player_id)).then(() => setNote("ID copied"), () => {})}>Copy</button>
            </p>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); run(async () => { const name = await rpc<string>("friend_request", { p_player_id: id }); setId(""); setNote(`Done: ${name}`); }); }}>
              <input className="input uppercase" aria-label="Friend's player ID" placeholder="Friend's ID" value={id} onChange={(e) => setId(e.target.value)} maxLength={12} autoComplete="off" />
              <button className="btn btn-primary" disabled={busy || id.replace(/[^a-z0-9]/gi, "").length !== 8}>Add</button>
            </form>
          </section>

          {!!data.incoming.length && (
            <section className="card space-y-2">
              <h2 className="font-semibold">Friend requests</h2>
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

          <section className="card">
            <h2 className="font-semibold">Your friends <span className="muted">({data.friends.length})</span></h2>
            {!data.friends.length && <><Art kind="matches" /><p className="muted text-center">Share your ID with a friend, or add theirs.</p></>}
            {byRating(data.friends, PLACEMENTS).map((c) => <Friend key={c.id} c={c} busy={busy} act={act(c)} challenge={() => open(rpc<string>("create_room", { ...options(), p_size: 2, p_invite: c.id }))} />)}
          </section>

          <section className="card space-y-2">
            <h2 className="font-semibold">Private room</h2>
            <p className="muted">These settings are used for rooms and challenges. No rating or XP changes.</p>
            <select className="input" aria-label="Battle style" value={format} onChange={(e) => setFormat(e.target.value as Format)}>
              {ROOM_FORMATS.map((f) => <option key={f} value={f}>{FORMATS[f][0]}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <select className="input" aria-label="Questions" value={total} onChange={(e) => setTotal(Number(e.target.value))}>{[5, 10, 15, 20].map((n) => <option key={n} value={n}>{n} questions</option>)}</select>
              <select className="input" aria-label="Players" value={size} onChange={(e) => setSize(Number(e.target.value))}>{[2, 3, 4].map((n) => <option key={n} value={n}>{n} players</option>)}</select>
            </div>
            <select className="input" aria-label="Subject" value={subject} onChange={(e) => { setSubject(e.target.value); setChapter(""); }}>
              <option value="">All subjects (mixed)</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{me.level ? s.name : `${s.level} ${s.name}`}</option>)}
            </select>
            {picked && (
              <select className="input" aria-label="Chapter" value={chapter} onChange={(e) => setChapter(e.target.value)}>
                <option value="">All chapters</option>
                {picked.chapters.map((c) => <option key={c.id} value={c.id}>{chapterLabel(c)}</option>)}
              </select>
            )}
            <button className="btn btn-primary w-full" disabled={busy} onClick={() => open(rpc<string>("create_room", { ...options(), p_size: size }))}>Create room</button>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); open(rpc<string>("join_room", { p_code: code })); }}>
              <input className="input uppercase" aria-label="Room code" placeholder="Room code" value={code} onChange={(e) => setCode(e.target.value)} maxLength={8} autoComplete="off" />
              <button className="btn" disabled={busy || code.trim().length < 6}>Join</button>
            </form>
          </section>

          {(!!data.outgoing.length || !!data.blocked.length) && (
            <details className="card">
              <summary className="cursor-pointer min-h-11 content-center font-semibold">Sent requests and blocked</summary>
              {data.outgoing.map((c) => <p key={c.id} className="flex items-center justify-between gap-3 py-1"><span>{c.name}<span className="muted block text-xs">Request sent</span></span><button className="btn" disabled={busy} onClick={() => respond(c.id, "cancel")}>Cancel</button></p>)}
              {data.blocked.map((c) => <p key={c.id} className="flex items-center justify-between gap-3 py-1"><span>{c.name}<span className="muted block text-xs">Blocked</span></span><button className="btn" disabled={busy} onClick={() => respond(c.id, "unblock")}>Unblock</button></p>)}
            </details>
          )}

          <label className="card flex items-center gap-3 cursor-pointer">
            <input type="checkbox" checked={data.open} disabled={busy} onChange={(e) => run(() => rpc("set_friend_requests", { p_open: e.target.checked }))} />
            <span>Allow friend requests<span className="muted block">Only someone who has your ID can ask. Friends see your name, picture, class and match rank.</span></span>
          </label>
        </>
      )}
    </>
  );
}

export default function Page() {
  return <Shell><Friends /></Shell>;
}
