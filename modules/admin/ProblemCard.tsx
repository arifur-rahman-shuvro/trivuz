"use client";
import { useState } from "react";
import { draftOf, type Raw } from "@/lib/import";
import Rich from "@/ui/Rich";
import QuestionForm from "./QuestionForm";

const L = "ABCDEF";

/** Edit (field by field, or as JSON for topics and pictures) and Delete for a question that is not yet in the bank. */
export function Fix({ q, busy, onSave, onDelete }: { q: Raw; busy: boolean; onSave: (next: Raw) => void; onDelete: () => void }) {
  const [mode, setMode] = useState<"" | "form" | "json">("");
  const [json, setJson] = useState("");
  const [error, setError] = useState("");
  if (mode === "form") return <QuestionForm start={draftOf(q)} saveLabel="Save and check" onSave={async (item) => { setMode(""); onSave({ ...q, ...item }); }} onCancel={() => setMode("")} />;
  if (mode === "json") {
    return (
      <div className="space-y-2">
        <textarea className="input font-mono text-sm" rows={14} spellCheck={false} aria-label="Question JSON" value={json} onChange={(e) => setJson(e.target.value)} />
        {error && <p className="error" role="alert">{error}</p>}
        <div className="flex gap-2">
          <button className="btn btn-primary" onClick={() => { try { onSave(JSON.parse(json)); setMode(""); setError(""); } catch (e) { setError("This is not valid JSON: " + (e as Error).message); } }}>Save and check</button>
          <button className="btn" onClick={() => { setMode(""); setError(""); }}>Cancel</button>
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap gap-2">
      <button className="btn" disabled={busy} onClick={() => setMode("form")}>Edit</button>
      <button className="btn btn-danger" disabled={busy} onClick={onDelete}>Delete</button>
      <button className="btn" disabled={busy} onClick={() => { setJson(JSON.stringify(q, null, 2)); setMode("json"); }}>Edit JSON</button>
    </div>
  );
}

/** A question as the admin pasted it, with what is wrong. */
export default function ProblemCard({ label, q, problems, ...fix }: { label: string; q: Raw; problems: string[]; busy: boolean; onSave: (next: Raw) => void; onDelete: () => void }) {
  const list = (x: unknown) => (Array.isArray(x) ? x.map(String) : []);
  return (
    <article className="border-t pt-2 space-y-1" style={{ borderColor: "var(--line)" }} aria-label={label}>
      {problems.map((p, i) => <p key={i} className="error">{p}</p>)}
      {!!q.stimulus && <div className="muted"><Rich text={String(q.stimulus)} /></div>}
      <div className="font-medium">{label}. <Rich text={String(q.question ?? "")} /></div>
      {list(q.statements).map((s, i) => <div key={i} className="pl-4"><Rich text={s} /></div>)}
      <ul className="pl-4">{list(q.options).map((o, i) => { const right = String(q.answer ?? "").trim().toUpperCase() === L[i]; return <li key={i} className={right ? "success font-semibold" : ""}>{L[i]}. <Rich text={o} />{right && " ✓"}</li>; })}</ul>
      <Fix q={q} {...fix} />
    </article>
  );
}
