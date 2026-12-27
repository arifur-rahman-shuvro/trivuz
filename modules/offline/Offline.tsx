"use client";
import { TransitionLoader } from "@/ui/loader/TrivuzLoader";
import Icon from "@/ui/Icon";
import { useEffect, useRef, useState } from "react";
import Rich from "@/ui/Rich";
import { feedback } from "@/lib/feedback";
import NoteList from "@/ui/NoteList";
import { savedNotes, type Note } from "@/lib/notes";
import { answerOffline, clearOffline, download, getPack, queued, sync } from "@/lib/offline";
import { filterPack, firstOpen, type Pack } from "@/lib/offlinePack";

const ROMAN = ["i", "ii", "iii", "iv", "v", "vi"];

/** Works with no network and no profile: everything it shows is on the device. */
export default function Offline() {
  const [pack, setPack] = useState<Pack | null | undefined>(undefined);
  const [waiting, setWaiting] = useState(0);
  const [online, setOnline] = useState(true);
  const [filter, setFilter] = useState("all");
  const [at, setAt] = useState(0);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const shownAt = useRef(Date.now());
  const [notes, setNotes] = useState<Note[]>([]);
  useEffect(() => setNotes(savedNotes()), []);

  useEffect(() => {
    let first = true;
    const read = async () => {
      setOnline(navigator.onLine);
      try {
        const p = (await getPack()) ?? null;
        setPack(p);
        setWaiting((await queued()).length);
        // Coming back after a closed app or a crash: continue at the first unanswered one.
        if (first && p) setAt(firstOpen(p.questions, p.answers));
        first = false;
      } catch {
        setPack(null);
        setMsg({ ok: false, text: "This browser does not allow saving questions, for example in a private window." });
      }
    };
    read();
    window.addEventListener("offlinechange", read);
    window.addEventListener("online", read);
    window.addEventListener("offline", read);
    return () => {
      window.removeEventListener("offlinechange", read);
      window.removeEventListener("online", read);
      window.removeEventListener("offline", read);
    };
  }, []);
  useEffect(() => { shownAt.current = Date.now(); }, [at, filter]);

  async function run(fn: () => Promise<unknown>, done: string) {
    setBusy(true);
    setMsg(null);
    try { await fn(); setMsg({ ok: true, text: done }); } catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
    setBusy(false);
  }

  const get = () => run(async () => {
    await sync();
    await download();
    setFilter("all");
    setAt(0);
  }, "Saved on this device. You can now practise without internet.");

  if (pack === undefined) return <TransitionLoader />;

  const list = pack ? filterPack(pack.questions, filter) : [];
  const q = list[Math.min(at, list.length - 1)];
  const chosen = q ? pack!.answers[q.version_id] : undefined;
  const done = list.filter((x) => pack!.answers[x.version_id] !== undefined);
  const L = q && /[\u0980-\u09FF]/.test(q.stem + q.options.join("")) ? ["ক", "খ", "গ", "ঘ", "ঙ", "চ"] : ["A", "B", "C", "D", "E", "F"];

  return (
    <main className="mx-auto max-w-2xl p-4 pb-10 space-y-4">
      {/* A full page load, so that the service worker can answer it. */}
      <a href="/" className="muted underline">← Home</a>
      <h1 className="text-2xl font-bold">Offline practice</h1>
      <p className="muted">{online ? "Online" : "No internet"}{pack && ` · ${pack.questions.length} questions saved ${new Date(pack.at).toLocaleDateString()}`}{waiting > 0 && ` · ${waiting} ${waiting === 1 ? "answer" : "answers"} waiting to sync`}</p>
      {msg && <p className={msg.ok ? "success" : "error"} role="status">{msg.text}</p>}

      {!pack && <p className="card">Download questions while you have internet: your revision that is due, your bookmarks and more from your subjects.</p>}
      <div className="flex gap-2">
        <button className="btn btn-primary flex-1" disabled={busy || !online} onClick={get}>{busy ? "Please wait…" : pack ? "Download a fresh set" : "Download questions"}</button>
        {waiting > 0 && <button className="btn" disabled={busy || !online} onClick={() => run(sync, "Answers synced.")}>Sync now</button>}
      </div>

      {pack && (
        <select className="input" aria-label="Which questions" value={filter} onChange={(e) => { setFilter(e.target.value); setAt(firstOpen(filterPack(pack.questions, e.target.value), pack.answers)); }}>
          <option value="all">All saved questions</option>
          <option value="due">Revision due</option>
          <option value="saved">Bookmarked</option>
          {[...new Set(pack.questions.map((x) => x.subject))].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      )}
      {pack && !q && <p className="card">No saved questions of this kind.</p>}

      {q && (
        <>
          <p className="font-semibold">Question {Math.min(at, list.length - 1) + 1} of {list.length} <span className="muted">· {done.filter((x) => pack!.answers[x.version_id] === x.correct).length}/{done.length} correct</span></p>
          <article className="card space-y-3">
            <p className="muted">{q.subject} · {q.chapter} · {q.topic} · {q.difficulty}{q.bookmarked && <> · <Icon name="star" size={12} className="fill-current" label="Bookmarked" /></>}</p>
            {q.stimulus && <div className="rounded-lg p-3" style={{ background: "var(--soft)" }}><Rich text={q.stimulus} /></div>}
            <div className="text-lg font-medium"><Rich text={q.stem} /></div>
            {q.statements.length > 0 && <ol>{q.statements.map((s, i) => <li key={i}>{ROMAN[i] ?? i + 1}. <Rich text={s} /></li>)}</ol>}
            <div className="space-y-2" role="radiogroup">
              {q.options.map((o, i) => {
                const shown = chosen !== undefined;
                const right = shown && q.correct === i;
                const wrong = chosen === i && !right;
                return (
                  <div key={`${q.version_id}:${i}`}>
                    <button role="radio" aria-checked={chosen === i} disabled={shown} className="w-full text-left rounded-xl border p-3 flex gap-3"
                      style={right ? { background: "var(--okbg)", borderColor: "var(--ok)" } : wrong ? { background: "var(--badbg)", borderColor: "var(--bad)" } : { borderColor: "var(--line)" }}
                      onClick={() => (feedback(i === q.correct ? "right" : "wrong"), answerOffline(q.version_id, i, Math.round((Date.now() - shownAt.current) / 1000)).catch((e) => setMsg({ ok: false, text: e.message })))}>
                      <b>{L[i]}</b><span className="flex-1"><Rich text={o} /></span>{right && <span><Icon name="check" /> Correct</span>}{wrong && <span><Icon name="cross" /> Your answer</span>}
                    </button>
                    {shown && q.option_explanations[i] && <p className="muted pl-9"><Rich text={q.option_explanations[i]} /></p>}
                  </div>
                );
              })}
            </div>
            {chosen !== undefined && q.explanation && <div className="border-t pt-3" style={{ borderColor: "var(--line)" }}><h2 className="font-semibold">Explanation</h2><Rich text={q.explanation} /></div>}
          </article>
          <div className="flex gap-2">
            <button className="btn flex-1" disabled={at === 0} onClick={() => setAt(at - 1)}>Previous</button>
            <button className="btn flex-1" disabled={at >= list.length - 1} onClick={() => setAt(at + 1)}>Next</button>
          </div>
        </>
      )}
      {notes.length > 0 && <><h2 className="font-semibold text-lg">Saved notes</h2><NoteList notes={notes} /></>}
      <p className="muted">Offline answers count for your revision, history and progress. They earn no XP and do not affect rankings.</p>
      {pack && <button className="btn w-full" disabled={busy} onClick={() => {
        if (confirm(waiting ? `${waiting} answers are not synced yet and will be lost. Remove anyway?` : "Remove the saved questions from this device?"))
          run(async () => { await clearOffline(); setPack(null); setWaiting(0); }, "Removed.");
      }}>Remove from this device</button>}
    </main>
  );
}
