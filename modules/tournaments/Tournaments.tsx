/* eslint-disable @next/next/no-img-element */
"use client";
import Icon from "@/ui/Icon";
import Skeleton from "@/ui/Skeleton";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import Shell from "@/shell/Shell";
import { rpc } from "@/lib/supabase";
import { enablePush, pushEnabled, pushSupported } from "@/lib/push";
import { CATEGORIES, FORMATS, isOver, phase, type Tournament } from "@/lib/tournament";
import { Glyph, Hero, PATHS, Retry } from "@/modules/play/parts";

const when = (iso: string) => new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
const FILTERS = {
  all: { label: "All", icon: "", has: () => true, none: "No tournaments yet!" },
  upcoming: { label: "Upcoming", icon: PATHS.calendar, has: (t: Tournament) => t.status === "published", none: "No upcoming tournaments" },
  ongoing: { label: "Ongoing", icon: PATHS.play, has: (t: Tournament) => t.status === "running", none: "No tournament is running" },
  completed: { label: "Completed", icon: PATHS.check, has: (t: Tournament) => isOver(t.status), none: "No finished tournaments yet" },
};
type Filter = keyof typeof FILTERS;

function PushButton() {
  const [state, setState] = useState<"off" | "on" | "unsupported" | "busy">("off");
  const [error, setError] = useState("");
  useEffect(() => {
    if (!pushSupported()) setState("unsupported");
    else pushEnabled().then((on) => on && setState("on"), () => {});
  }, []);
  async function turnOn() {
    setState("busy");
    setError("");
    try { await enablePush(); setState("on"); } catch (e) { setError((e as Error).message); setState("off"); }
  }
  if (state === "unsupported") return <Link href="/inbox" className="pl-pill pl-solid"><Glyph d={PATHS.bell} size={16} /> See notifications</Link>;
  return (
    <>
      <button type="button" className="pl-pill pl-solid" disabled={state !== "off"} onClick={turnOn}>
        <Glyph d={PATHS.bell} size={16} /> {state === "on" ? "Notifications are on" : state === "busy" ? "Turning on…" : "Turn on Notifications"}
      </button>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}

function Tournaments() {
  const [items, setItems] = useState<Tournament[] | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [error, setError] = useState("");
  const tabs = useRef<HTMLDivElement>(null);
  const load = useCallback(() => { setError(""); rpc<{ items: Tournament[] }>("tournaments_list").then((d) => setItems(d.items), (e) => setError(e.message)); }, []);
  useEffect(load, [load]);
  const shown = (items ?? []).filter(FILTERS[filter].has);

  return (
    <div className="tp pl">
      <Hero title="Tournaments" text="Compete in exciting tournaments!" art="star-trophy">
        <span className="pl-confetti" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} />)}</span>
      </Hero>
      <div className="pl-tabs pl-four" role="group" aria-label="Filter" ref={tabs}>
        {(Object.keys(FILTERS) as Filter[]).map((f) => (
          <button type="button" key={f} className="tp-chip" aria-pressed={filter === f} onClick={() => setFilter(f)}>
            {FILTERS[f].icon && <Glyph d={FILTERS[f].icon} size={14} />}{FILTERS[f].label}
          </button>
        ))}
      </div>
      {error && <Retry error={error} retry={load} />}
      {!items && !error && <Skeleton />}
      {items && !shown.length && (
        <section className="tp-card pl-empty">
          <span className="pl-sky" aria-hidden="true"><i /><i /><i /><img src="/play/trophy-empty.webp" alt="" /></span>
          <h2>{FILTERS[filter].none}</h2>
          <p className="tp-note">New ones show up here and in your notifications.</p>
          <PushButton />
        </section>
      )}
      {shown.map((t) => (
        <Link key={t.id} href={`/tournaments/view?id=${t.id}`} className="tp-card pl-row">
          <img src="/play/star-trophy.webp" alt="" width="54" />
          <span className="pl-grow">
            <small>{CATEGORIES[t.category]} · {FORMATS[t.format]}</small>
            <b>{t.title}</b>
            <small>{phase(t)} · starts {when(t.starts_at)} · {t.players} joined</small>
            {t.placement ? <small><Icon name="medal" /> You: place {t.placement}</small> : t.registered && !isOver(t.status) && <small className="pl-joined">You joined</small>}
          </span>
          <span className="tp-go" aria-hidden="true"><Glyph d={PATHS.arrow} size={16} /></span>
        </Link>
      ))}

      <section className="tp-card">
        <h2 className="pl-star"><img src="/practice/i-crown.webp" alt="" />Why Join Tournaments?</h2>
        <ul className="pl-why">
          {[["i-bolt", "Test Your Skills", "Same paper, same clock"], ["i-cup", "Win Rewards", "Earn XP for your place"], ["i-bars", "Track Progress", "See your standing"]].map(([icon, title, text]) => (
            <li key={icon}><img src={`/practice/${icon}.webp`} alt="" /><b>{title}</b><small>{text}</small></li>
          ))}
        </ul>
      </section>
      <section className="pl-banner">
        <span>
          <b>Be a Champion!</b>Join upcoming tournaments and show your talent!
          <button type="button" className="pl-pill" onClick={() => { setFilter("upcoming"); tabs.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>Explore Now <Glyph d={PATHS.arrow} size={14} /></button>
        </span>
        <img src="/home/trophy.webp" alt="" />
      </section>
    </div>
  );
}

export default function Page() {
  return <Shell><Tournaments /></Shell>;
}
