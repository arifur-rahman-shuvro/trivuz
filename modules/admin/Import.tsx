"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import AdminShell from "@/shell/AdminShell";
import { useMe } from "@/shell/Shell";
import { can } from "@/lib/roles";
import Rich from "@/ui/Rich";
import ImageUpload from "./ImageUpload";
import TopicPicker, { findPath } from "./TopicPicker";
import { loadTree, type Subject } from "@/lib/curriculum";
import { buildPayload, previewQuestions, template, type Preview } from "@/lib/import";
import { xlsxToTable } from "@/lib/xlsx";
import { rpc } from "@/lib/supabase";

type Note = { item: string; message: string };
type Result = { valid: number; inserted: number; errors: Note[]; duplicates: Note[]; created: string[] };

function Import() {
  const reviewer = can(useMe().role, "review");
  const [tree, setTree] = useState<Subject[]>([]);
  const [topic, setTopic] = useState(useSearchParams().get("topic") ?? "");
  const [text, setText] = useState("");
  const [publish, setPublish] = useState(true);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { loadTree().then(setTree, (e) => setError(e.message)); }, []);

  const path = findPath(tree, topic);
  let preview: Preview[] = [];
  if (result && !result.inserted) {
    try { preview = previewQuestions(buildPayload(text, path)); } catch {}
  }

  async function send(dryRun: boolean) {
    setBusy(true);
    setError("");
    try {
      const r = await rpc<Result>("admin_import", { p_payload: buildPayload(text, path), p_publish: reviewer && publish, p_dry_run: dryRun });
      setResult(r);
      if (r.inserted) { setText(""); loadTree().then(setTree, () => {}); }
    } catch (e) {
      setError((e as Error).message);
      setResult(null);
    }
    setBusy(false);
  }

  return (
    <>
      <h1 className="text-2xl font-bold">Add questions</h1>
      <section className="card space-y-2">
        <h2 className="font-semibold">1. Topic</h2>
        <TopicPicker tree={tree} value={topic} onChange={(v) => { setTopic(v); setResult(null); setCopied(false); }} />
      </section>
      {path && (
        <section className="card space-y-2">
          <h2 className="font-semibold">2. JSON format for this topic</h2>
          <p className="muted">
            Required: question, options (4 to 6), answer (A, B, C, D). Optional: explanation, option_explanations, difficulty (easy, medium, hard), board, year, source, suggested_time_limit_seconds (10 to 600; estimated if left out), statements (for i, ii, iii), steps (a list, for step-by-step solutions), subtopic (created if new), stimulus with the same group value (shared stem). Math goes between $ signs. Change level, subject, chapter or topic in the JSON and missing ones are created when you add. Tables: one row per line, like | x | y |.
          </p>
          <pre tabIndex={0} aria-label="JSON format" className="overflow-auto max-h-72 text-sm rounded-lg p-3" style={{ background: "var(--soft)" }}>{template(path)}</pre>
          <button className="btn" onClick={async () => { try { await navigator.clipboard.writeText(template(path)); setCopied(true); } catch { setError("Copy failed. Select the text and copy it."); } }}>{copied ? "Copied ✓" : "Copy format"}</button>
        </section>
      )}
      <ImageUpload />
      <section className="card space-y-2">
        <h2 className="font-semibold">3. Paste JSON or a table</h2>
        <p className="muted">A table can be a CSV or Excel file, or cells copied from Excel or Google Sheets. First row: question, A, B, C, D, answer, then any of explanation, difficulty, board, year, source, stimulus, group, subtopic, statements and steps (split with |). Excel (.xlsx) files can be opened too.</p>
        <input type="file" accept=".csv,.tsv,.json,.txt,.xlsx" aria-label="Open a CSV, Excel or JSON file" onChange={async (e) => {
          const file = e.target.files?.[0];
          if (file) {
            try {
              setText(file.name.toLowerCase().endsWith(".xlsx") ? await xlsxToTable(await file.arrayBuffer()) : await file.text());
              setResult(null);
              setError("");
            } catch (err) {
              setError((err as Error).message);
            }
          }
          e.target.value = "";
        }} />
        <textarea className="input font-mono text-sm" rows={12} spellCheck={false} value={text} onChange={(e) => { setText(e.target.value); setResult(null); }} aria-label="Questions" />
        {reviewer ? (
          <label className="flex items-center gap-2 min-h-11">
            <input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} />
            Publish now (turn off to save as draft and review first)
          </label>
        ) : <p className="muted">Your questions are saved as drafts. A reviewer publishes them.</p>}
        <div className="flex gap-2">
          <button className="btn flex-1" disabled={busy || !text.trim()} onClick={() => send(true)}>Check</button>
          <button className="btn btn-primary flex-1" disabled={busy || !result || result.errors.length > 0 || !result.valid || result.inserted > 0} onClick={() => send(false)}>
            Add {result?.valid && !result.inserted ? result.valid : ""} {result?.valid === 1 && !result.inserted ? "question" : "questions"}
          </button>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        {result && result.inserted > 0 && <p className="success" role="status">{result.inserted} questions added{reviewer && publish ? " and published" : " as drafts"}.</p>}
        {result && !result.inserted && !result.errors.length && <p className="success" role="status">{result.valid} {result.valid === 1 ? "question is" : "questions are"} ready.</p>}
        {!!result?.created?.length && (
          <div className="muted"><b>{result.inserted ? "Created" : "Will be created"} in Curriculum:</b>
            <ul>{result.created.map((n) => <li key={n}>{n}</li>)}</ul>
          </div>
        )}
        {result && result.errors.length > 0 && (
          <div className="error" role="alert"><b>Nothing was added. Fix these:</b>
            <ul>{result.errors.map((n, i) => <li key={i}>{n.item}: {n.message}</li>)}</ul>
          </div>
        )}
        {result && result.duplicates.length > 0 && (
          <div className="muted"><b>{result.duplicates.length} duplicates skipped:</b>
            <ul>{result.duplicates.map((n, i) => <li key={i}>{n.item}: {n.message}</li>)}</ul>
          </div>
        )}
      </section>
      {preview.length > 0 && (
        <section className="card space-y-3" aria-label="Preview">
          <h2 className="font-semibold">Preview{preview.length > 20 ? ` (first 20 of ${preview.length})` : ""}</h2>
          {preview.slice(0, 20).map((q, n) => (
            <article key={n} className="border-t pt-2" style={{ borderColor: "var(--line)" }}>
              {q.stimulus && <div className="muted"><Rich text={q.stimulus} /></div>}
              <div className="font-medium">{n + 1}. <Rich text={q.question} /></div>
              {q.statements.map((s, i) => <div key={i} className="pl-4"><Rich text={s} /></div>)}
              <ul className="pl-4">{q.options.map((o, i) => <li key={i} className={q.answer === "ABCDEF"[i] ? "success font-semibold" : ""}>{"ABCDEF"[i]}. <Rich text={o} />{q.answer === "ABCDEF"[i] && " ✓"}</li>)}</ul>
            </article>
          ))}
        </section>
      )}
    </>
  );
}

export default function Page() {
  return <AdminShell perm="content"><Suspense><Import /></Suspense></AdminShell>;
}
