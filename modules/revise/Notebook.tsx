/* eslint-disable @next/next/no-img-element */
"use client";
import Skeleton from "@/ui/Skeleton";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Shell from "@/shell/Shell";
import Rich from "@/ui/Rich";
import { rpc, supabase } from "@/lib/supabase";
import { Glyph, Hero, PATHS, Retry } from "@/modules/play/parts";

type Row = { question_id: string; subject: string; chapter: string; topic: string; stimulus: string | null; stem: string; statements: string[]; options: string[]; correct: number; explanation: string | null; wrong: number; state: string; note: string | null };
const L = "ABCDEF";
const PRINTER = "M7 9V3h10v6M7 18H4v-8h16v8h-3M7 14h10v7H7z";
const EDIT = "M13 4H5v16h14v-7M18 3l3 3-9 9H9v-3z";

function Note({ question, initial }: { question: string; initial: string }) {
  const [note, setNote] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  async function save() {
    const text = note.trim();
    setBusy(true);
    const { error } = text
      ? await supabase.from("question_notes").upsert({ question_id: question, note: text, updated_at: new Date().toISOString() }, { onConflict: "user_id,question_id" })
      : await supabase.from("question_notes").delete().eq("question_id", question);
    setBusy(false);
    setMsg(error ? error.message : "Saved");
    if (!error) setSaved(text);
  }
  return (
    <div>
      {saved && <p className="hidden print:block">Note: {saved}</p>}
      <div className="print:hidden pl-stack">
        <div className="pl-note">
          <span aria-hidden="true"><Glyph d={EDIT} size={20} /></span>
          <textarea rows={2} maxLength={1000} placeholder="Your note (optional)…" aria-label="Your note" value={note} onChange={(e) => { setNote(e.target.value); setMsg(""); }} />
        </div>
        {note.trim() !== saved && <button type="button" className="pl-pill pl-solid" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save note"}</button>}
        {msg && <span className="tp-note" role="status">{msg}</span>}
      </div>
    </div>
  );
}

function Notebook() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [subject, setSubject] = useState("");
  const load = useCallback(() => { setError(""); rpc<Row[]>("my_notebook").then(setRows, (e) => setError(e.message)); }, []);
  useEffect(load, [load]);
  const subjects = [...new Set(rows?.map((r) => r.subject))];
  const shown = rows?.filter((r) => !subject || r.subject === subject) ?? [];
  return (
    <div className="tp pl pl-book">
      <div className="print:hidden"><Hero title="Mistake Notebook" text="Learn from your mistakes!" art="notebook-hero" folder="boards" wide /></div>
      <p className="pl-printtitle">Mistake Notebook</p>
      <div className="pl-actions print:hidden">
        <Link href="/revise" className="pl-pill"><Glyph d="M20 12H5M11 6l-6 6 6 6" size={17} /> Back</Link>
        <select aria-label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)}>
          <option value="">All subjects</option>
          {subjects.map((s) => <option key={s}>{s}</option>)}
        </select>
        <button type="button" className="pl-pill" disabled={!shown.length} onClick={() => window.print()}><Glyph d={PRINTER} size={17} /> Print / PDF</button>
      </div>
      {error && <Retry error={error} retry={load} />}
      {!rows && !error && <Skeleton />}
      {rows && !rows.length && (
        <section className="tp-card pl-none">
          <h2>No mistakes yet.</h2>
          <p>Questions you get wrong are collected here.</p>
          <Link href="/practice" className="pl-pill pl-solid">Start practising <Glyph d={PATHS.arrow} size={14} /></Link>
        </section>
      )}
      {shown.map((r, i) => (
        <article key={r.question_id} className="tp-card pl-stack pl-q break-inside-avoid">
          <div className="pl-tags">
            {(i === 0 || shown[i - 1].topic !== r.topic || shown[i - 1].chapter !== r.chapter) && (
              <h2><img src="/boards/notebook-warning.webp" alt="" />{r.subject} · {r.chapter} · {r.topic}</h2>
            )}
            <p>Wrong {r.wrong} {r.wrong === 1 ? "time" : "times"} <Glyph d={PATHS.clock} size={15} /><span className="capitalize">{r.state}</span></p>
          </div>
          {r.stimulus && <div><Rich text={r.stimulus} /></div>}
          <div className="pl-stem"><Rich text={r.stem} /></div>
          {r.statements.map((s, n) => <p key={n}>{["i", "ii", "iii", "iv", "v", "vi"][n]}. <Rich text={s} /></p>)}
          <ul className="pl-options">
            {r.options.map((o, n) => (
              <li key={n} className={n === r.correct ? "pl-right" : ""}>
                {n === r.correct ? <i role="img" aria-label="Correct answer">✓</i> : <b>{L[n]}.</b>}
                <div><Rich text={o} /></div>
              </li>
            ))}
          </ul>
          {r.explanation && (
            <div className="pl-explain">
              <h3><img src="/progress/light-bulb.webp" alt="" />Explanation</h3>
              <div><Rich text={r.explanation} /></div>
            </div>
          )}
          <Note question={r.question_id} initial={r.note ?? ""} />
        </article>
      ))}
    </div>
  );
}

export default function Page() {
  return <Shell><Notebook /></Shell>;
}
