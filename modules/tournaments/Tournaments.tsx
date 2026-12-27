"use client";
import Icon from "@/ui/Icon";
import Skeleton from "@/ui/Skeleton";
import Link from "next/link";
import { useEffect, useState } from "react";
import Shell from "@/shell/Shell";
import { rpc } from "@/lib/supabase";
import { CATEGORIES, FORMATS, isOver, phase, type Tournament } from "@/lib/tournament";

const when = (iso: string) => new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });

function Tournaments() {
  const [items, setItems] = useState<Tournament[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { rpc<{ items: Tournament[] }>("tournaments_list").then((d) => setItems(d.items), (e) => setError(e.message)); }, []);

  const groups: [string, Tournament[]][] = items ? [
    ["Your tournaments", items.filter((t) => t.registered && !isOver(t.status))],
    ["Open to join", items.filter((t) => !t.registered && !isOver(t.status)).reverse()],
    ["History", items.filter((t) => isOver(t.status))],
  ] : [];

  return (
    <>
      <h1 className="text-2xl font-bold">Tournaments</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {!items && !error && <Skeleton />}
      {items?.length === 0 && <p className="card empty">No tournaments yet. New ones show up here and in your notifications.</p>}
      {groups.map(([title, list]) => list.length > 0 && (
        <section key={title} className="space-y-2">
          <h2 className="font-semibold">{title}</h2>
          {list.map((t) => (
            <Link key={t.id} href={`/tournaments/view?id=${t.id}`} className="card block">
              <span className="muted block">{CATEGORIES[t.category]} · {FORMATS[t.format]}</span>
              <b className="block">{t.title}</b>
              <span className="muted block">{phase(t)} · starts {when(t.starts_at)} · {t.players} joined</span>
              {t.placement && <span className="block"><Icon name="medal" /> You: place {t.placement}</span>}
            </Link>
          ))}
        </section>
      ))}
    </>
  );
}

export default function Page() {
  return <Shell><Tournaments /></Shell>;
}
