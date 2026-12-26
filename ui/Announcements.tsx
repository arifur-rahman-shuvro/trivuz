"use client";
import Icon from "./Icon";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Row = { id: string; title: string; body: string; level: string | null; ends_at: string | null };
const seen = (): string[] => { try { return JSON.parse(localStorage.getItem("dismissed") ?? "[]"); } catch { return []; } };

export default function Announcements({ level }: { level: string | null }) {
  const [rows, setRows] = useState<Row[]>([]);
  useEffect(() => {
    supabase.from("announcements").select("id,title,body,level,ends_at").order("created_at", { ascending: false }).limit(10).then(({ data }) => {
      const hidden = seen();
      setRows(((data ?? []) as Row[]).filter((r) => !hidden.includes(r.id) && (!r.level || !level || r.level === level) && (!r.ends_at || Date.parse(r.ends_at) > Date.now())).slice(0, 3));
    });
  }, [level]);
  return rows.map((r) => (
    <section key={r.id} className="card flex gap-3 items-start" style={{ borderColor: "var(--accent)" }}>
      <div className="flex-1"><h2 className="font-semibold"><Icon name="megaphone" /> {r.title}</h2>{r.body && <p>{r.body}</p>}</div>
      <button className="btn" aria-label={`Dismiss ${r.title}`} onClick={() => {
        setRows(rows.filter((x) => x.id !== r.id));
        try { localStorage.setItem("dismissed", JSON.stringify([...seen(), r.id].slice(-50))); } catch {}
      }}><Icon name="cross" /></button>
    </section>
  ));
}
