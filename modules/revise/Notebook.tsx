"use client";
import Icon from "@/ui/Icon";
import Skeleton from "@/ui/Skeleton";
import Link from "next/link";
import { useEffect, useState } from "react";
import Shell from "@/shell/Shell";
import Rich from "@/ui/Rich";
import { rpc, supabase } from "@/lib/supabase";

type Row = { question_id: string; subject: string; chapter: string; topic: string; stimulus: string | null; stem: string; statements: string[]; options: string[]; correct: number; explanation: string | null; wrong: number; state: string; note: string | null };
const L = "ABCDEF";

function Note({ question, initial }: { question: string; initial: string }) {
  const [note, setNote] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [msg, setMsg] = useState("");
  async function save() {
    const text = note.trim();
    const { error } = text
      ? await supabase.from("question_notes").upsert({ question_id: question, note: text, updated_at: new Date().toISOString() }, { onConflict: "user_id,question_id" })
      : await supabase.from("question_notes").delete().eq("question_id", question);
    setMsg(error ? error.message : "Saved");
    if (!error) setSaved(text);
  }
  return (
    <div className="space-y-1">
      {saved && <p className="hidden print:block">Note: {saved}</p>}
      <div className="print:hidden space-y-1">
        <textarea className="input" rows={2} maxLength={1000} placeholder="Your note" aria-label="Your note" value={note} onChange={(e) => { setNote(e.target.value); setMsg(""); }} />
        {note.trim() !== saved && <button className="btn" onClick={save}>Save note</button>}
        {msg && <span className="muted" role="status"> {msg}</span>}
      </div>
    </div>
  );
}

function Notebook() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [subject, setSubject] = useState("");
  useEffect(() => { rpc<Row[]>("my_notebook").then(setRows, (e) => setError(e.message)); }, []);
  const subjects = [...new Set(rows?.map((r) => r.subject))];
  const shown = rows?.filter((r) => !subject || r.subject === subject) ?? [];
  return (
    <>
      <h1 className="text-2xl font-bold">Mistake notebook</h1>
      <div className="flex gap-2 print:hidden">
        <Link href="/revise" className="btn">Back</Link>
        <select className="input" aria-label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)}>
          <option value="">All subjects</option>
          {subjects.map((s) => <option key={s}>{s}</option>)}
        </select>
        <button className="btn whitespace-nowrap" disabled={!shown.length} onClick={() => window.print()}>Print / PDF</button>
      </div>
      {error && <p className="error">{error}</p>}
      {!rows && !error && <Skeleton />}
      {rows && !rows.length && <p className="muted empty">No mistakes yet.</p>}
      {shown.map((r, i) => (
        <article key={r.question_id} className="card space-y-2 break-inside-avoid">
          {(i === 0 || shown[i - 1].topic !== r.topic || shown[i - 1].chapter !== r.chapter) && <h2 className="font-semibold">{r.subject} · {r.chapter} · {r.topic}</h2>}
          <p className="muted">Wrong {r.wrong} {r.wrong === 1 ? "time" : "times"} · <span className="capitalize">{r.state}</span></p>
          {r.stimulus && <div><Rich text={r.stimulus} /></div>}
          <p className="font-medium"><Rich text={r.stem} /></p>
          {r.statements.map((s, n) => <p key={n}>{["i", "ii", "iii", "iv", "v", "vi"][n]}. <Rich text={s} /></p>)}
          <ul>{r.options.map((o, n) => <li key={n} className={n === r.correct ? "font-bold" : ""}>{L[n]}. <Rich text={o} />{n === r.correct && <> <Icon name="check" label="Correct answer" /></>}</li>)}</ul>
          {r.explanation && <p className="muted"><Rich text={r.explanation} /></p>}
          <Note question={r.question_id} initial={r.note ?? ""} />
        </article>
      ))}
    </>
  );
}

export default function Page() {
  return <Shell><Notebook /></Shell>;
}
