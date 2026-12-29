/* eslint-disable @next/next/no-img-element */
"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Shell from "@/shell/Shell";
import { rpc } from "@/lib/supabase";
import { Glyph, Hero, PATHS } from "./parts";
import { useRoomSettings } from "./settings";

function Room() {
  const router = useRouter();
  const { fields, options, size } = useRoomSettings();
  const [joining, setJoining] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function open(room: () => Promise<string>) {
    setBusy(true);
    setError("");
    try { router.push(`/arena/match?id=${await room()}`); } catch (e) { setError((e as Error).message); setBusy(false); }
  }
  return (
    <div className="tp pl">
      <Hero title="Private Room" text="Create your own room and play privately!" art="room-door" wide />
      <section className="tp-card pl-stack">
        <h2 className="tp-h2 pl-mark">Room Settings</h2>
        {fields}
      </section>
      <Link href="/friends" className="pl-banner">
        <span><b>Play with Friends</b>Add friends and challenge them directly</span>
        <img src="/play/shield-lock.webp" alt="" />
      </Link>
      {error && <p className="error" role="alert">{error}</p>}
      <button type="button" className="tp-cta" disabled={busy} onClick={() => open(() => rpc<string>("create_room", { ...options(), p_size: size }))}><Glyph d={PATHS.play} /> {busy ? "Please wait…" : "Create Room"}</button>
      <section className="tp-card pl-stack">
        <div className="pl-code">
          <span aria-hidden="true"><Glyph d={PATHS.info} size={24} /></span>
          <div><h2>Room Code</h2><p className="tp-note">Got a code from a friend? Join their room.</p></div>
          <button type="button" className="pl-pill" aria-expanded={joining} onClick={() => setJoining(!joining)}>Join</button>
        </div>
        {joining && (
          <form className="pl-add" onSubmit={(e) => { e.preventDefault(); open(() => rpc<string>("join_room", { p_code: code })); }}>
            <input autoFocus className="uppercase" aria-label="Room code" placeholder="Room code" value={code} onChange={(e) => setCode(e.target.value)} maxLength={8} autoComplete="off" />
            <button className="pl-pill pl-solid" disabled={busy || code.trim().length < 6}>Enter</button>
          </form>
        )}
        <p className="tp-note">Your own room code is shown after you create a room.</p>
      </section>
    </div>
  );
}

export default function Page() {
  return <Shell><Room /></Shell>;
}
