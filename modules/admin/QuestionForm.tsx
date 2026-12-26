"use client";
import { useEffect, useState } from "react";
import Rich from "@/ui/Rich";
import { problems, reorder, toItem, type Draft } from "@/lib/form";

const L = "ABCDEF";

/** One question, field by field. `onSave` throws with the server's reason when it refuses. */
export default function QuestionForm({ start, saveLabel, onSave, onCancel }: { start: Draft; saveLabel: string; onSave: (item: ReturnType<typeof toItem>) => Promise<void>; onCancel: () => void }) {
  const [d, setD] = useState(start);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const dirty = d !== start;
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));
  const option = (i: number, patch: Partial<Draft["options"][number]>) => set({ options: d.options.map((o, n) => (n === i ? { ...o, ...patch } : o)) });
  const area = (key: "stimulus" | "question" | "statements" | "explanation" | "steps", label: string, rows = 2) => (
    <label className="block">{label}<textarea className="input" rows={rows} value={d[key]} onChange={(e) => set({ [key]: e.target.value })} /></label>
  );
  const input = (key: "seconds" | "source" | "board" | "year", label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block">{label}<input className="input" value={d[key]} onChange={(e) => set({ [key]: e.target.value })} {...props} /></label>
  );
  const todo = problems(d);

  return (
    <form className="space-y-2" onSubmit={async (e) => {
      e.preventDefault();
      setBusy(true);
      setError("");
      try { await onSave(toItem(d)); } catch (err) { setError((err as Error).message); }
      setBusy(false);
    }}>
      {area("question", "Question", 3)}
      <details open={!!start.stimulus || !!start.statements}>
        <summary className="cursor-pointer min-h-11 content-center muted">Stem passage and i, ii, iii statements</summary>
        {area("stimulus", "Passage (stimulus)")}
        {area("statements", "Statements, one per line", 3)}
      </details>
      <fieldset className="space-y-2">
        <legend className="font-semibold">Options (select the right one)</legend>
        {d.options.map((o, i) => (
          <div key={i} className="space-y-1">
            <div className="flex items-center gap-2">
              <input type="radio" name="correct" aria-label={`Option ${L[i]} is right`} checked={d.correct === i} onChange={() => set({ correct: i })} />
              <input className="input flex-1 min-w-0" aria-label={`Option ${L[i]}`} placeholder={`Option ${L[i]}`} value={o.text} onChange={(e) => option(i, { text: e.target.value })} />
              <button type="button" className="btn !px-0 w-11" aria-label={`Move option ${L[i]} up`} disabled={i === 0} onClick={() => setD(reorder(d, i, i - 1))}>↑</button>
              <button type="button" className="btn !px-0 w-11" aria-label={`Remove option ${L[i]}`} disabled={d.options.length <= 4} onClick={() => setD(reorder(d, i, null))}>✕</button>
            </div>
            <input className="input text-sm" aria-label={`Why, option ${L[i]}`} placeholder={`Why ${L[i]} is right or wrong (optional)`} value={o.why} onChange={(e) => option(i, { why: e.target.value })} />
          </div>
        ))}
        {d.options.length < 6 && <button type="button" className="btn" onClick={() => set({ options: [...d.options, { text: "", why: "" }] })}>Add option</button>}
      </fieldset>
      {area("explanation", "Explanation", 3)}
      {area("steps", "Calculation steps, one per line (optional)")}
      <div className="grid grid-cols-2 gap-2">
        <label className="block">Difficulty
          <select className="input" value={d.difficulty} onChange={(e) => set({ difficulty: e.target.value })}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select>
        </label>
        {input("seconds", "Solve time (seconds)", { inputMode: "numeric", placeholder: "Estimated" })}
        {input("board", "Board", { maxLength: 40 })}
        {input("year", "Year", { inputMode: "numeric", maxLength: 4 })}
      </div>
      {input("source", "Source")}
      <p className="muted text-sm">Maths goes between $ signs. Leave solve time empty to have it estimated.</p>
      <button type="button" className="btn w-full" aria-expanded={preview} onClick={() => setPreview(!preview)}>{preview ? "Hide preview" : "Preview"}</button>
      {preview && (
        <div className="rounded-lg p-3 space-y-1" style={{ background: "var(--soft)" }} aria-label="Preview">
          {d.stimulus && <div><Rich text={d.stimulus} /></div>}
          <div className="font-medium"><Rich text={d.question} /></div>
          {toItem(d).statements.map((s, i) => <div key={i}>{["i", "ii", "iii", "iv", "v", "vi"][i]}. <Rich text={s} /></div>)}
          {d.options.map((o, i) => <div key={i} className={d.correct === i ? "font-bold" : ""}>{L[i]}. <Rich text={o.text} />{d.correct === i && " ✓"}</div>)}
        </div>
      )}
      {dirty && todo.map((p) => <p key={p} className="muted">{p}</p>)}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="flex gap-2">
        <button className="btn btn-primary flex-1" disabled={busy || todo.length > 0}>{saveLabel}</button>
        <button type="button" className="btn" onClick={() => (!dirty || confirm("Discard your changes?")) && onCancel()}>Cancel</button>
      </div>
    </form>
  );
}
