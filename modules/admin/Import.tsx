"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import AdminShell from "@/shell/AdminShell";
import { useMe } from "@/shell/Shell";
import { can } from "@/lib/roles";
import Rich from "@/ui/Rich";
import AiPrompt from "./AiPrompt";
import ProblemCard from "./ProblemCard";
import ImageUpload from "./ImageUpload";
import PackageImport from "./PackageImport";
import Tabs from "@/ui/Tabs";
import TopicPicker, { findPath } from "./TopicPicker";
import { loadTree, type Subject } from "@/lib/curriculum";
import { buildPayload, changeQuestions, previewQuestions, questionAt, type Preview, type Raw } from "@/lib/import";
import { xlsxToTable } from "@/lib/xlsx";
import { rpc } from "@/lib/supabase";

type Note = { item: string; message: string; block?: number; q?: number };
type Result = { valid: number; inserted: number; errors: Note[]; duplicates: Note[]; created: string[] };

function Import() {
  const reviewer = can(useMe().role, "review");
  const [tree, setTree] = useState<Subject[]>([]);
  const [topic, setTopic] = useState(useSearchParams().get("topic") ?? "");
  const [text, setText] = useState("");
  const [publish, setPublish] = useState(true);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"Two files" | "Paste or table">("Two files");
  useEffect(() => { loadTree().then(setTree, (e) => setError(e.message)); }, []);

  const path = findPath(tree, topic);
  let preview: Preview[] = [];
  if (result && !result.inserted) {
    try { preview = previewQuestions(buildPayload(text, path)); } catch {}
  }

  async function send(dryRun: boolean, input = text) {
    setBusy(true);
    setError("");
    try {
      const r = await rpc<Result>("admin_import", { p_payload: buildPayload(input, path), p_publish: reviewer && publish, p_dry_run: dryRun });
      setResult(r);
      if (r.inserted) { setText(""); loadTree().then(setTree, () => {}); }
    } catch (e) {
      setError((e as Error).message);
      setResult(null);
    }
    setBusy(false);
  }

  // Each problem with the question it belongs to, so it can be fixed right here.
  let payload: unknown = null;
  if (result && !result.inserted) {
    try { payload = buildPayload(text, path); } catch {}
  }
  const cards = new Map<string, { block: number; q: number; question: Raw; problems: string[]; duplicate: boolean }>();
  const loose: Note[] = [];
  const collect = (notes: Note[], duplicate: boolean) => {
    for (const n of notes) {
      const question = payload && n.block && n.q ? questionAt(payload, n.block, n.q) : undefined;
      if (!question) { if (!duplicate) loose.push(n); continue; }
      const key = `${n.block}:${n.q}`;
      const card = cards.get(key) ?? { block: n.block!, q: n.q!, question, problems: [], duplicate };
      card.problems.push(duplicate ? "Already in the question bank (it will be left out)." : n.message);
      cards.set(key, card);
    }
  };
  if (result && !result.inserted) { collect(result.errors, false); collect(result.duplicates, true); }
  const duplicates = [...cards.values()].filter((c) => c.duplicate);

  /** Writes the change into the pasted text and checks again. */
  function change(changes: { block: number; q: number; next: Raw | null }[]) {
    const next = changeQuestions(payload, changes);
    setText(next);
    send(true, next);
  }

  return (
    <>
      <h1 className="wide-main text-2xl font-bold">Add questions</h1>
      <div className="split"><div className="col">
      <section className="card space-y-2">
        <h2 className="font-semibold">1. Topic <span className="muted font-normal">(optional when the JSON names it)</span></h2>
        <TopicPicker tree={tree} value={topic} onChange={(v) => { setTopic(v); setResult(null); }} />
      </section>
      <AiPrompt tree={tree} path={path} />
      </div><div className="col">
      <Tabs tabs={["Two files", "Paste or table"] as const} value={tab} onChange={setTab} label="How to add" />
      <div className="col" hidden={tab !== "Two files"}><PackageImport reviewer={reviewer} onImported={() => loadTree().then(setTree, () => {})} /></div>
      {tab === "Paste or table" && <>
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
        {loose.length > 0 && (
          <div className="error" role="alert"><b>Nothing was added. Fix these:</b>
            <ul>{loose.map((n, i) => <li key={i}>{n.item}: {n.message}</li>)}</ul>
          </div>
        )}
        {cards.size > 0 && (
          <div className="space-y-2">
            <h3 className="font-semibold">{cards.size} {cards.size === 1 ? "question needs" : "questions need"} a look</h3>
            {duplicates.length > 1 && <button className="btn btn-danger" disabled={busy} onClick={() => change(duplicates.map((c) => ({ block: c.block, q: c.q, next: null })))}>Delete all {duplicates.length} duplicates</button>}
            {[...cards.values()].map((c) => (
              <ProblemCard key={`${c.block}:${c.q}:${c.problems.join()}`} label={result && (payload as { length?: number })?.length ? `Block ${c.block}, question ${c.q}` : `Question ${c.q}`} q={c.question} problems={c.problems} busy={busy}
                onSave={(next) => change([{ block: c.block, q: c.q, next }])} onDelete={() => change([{ block: c.block, q: c.q, next: null }])} />
            ))}
          </div>
        )}
      </section>
      {preview.length > 0 && cards.size === 0 && (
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
      </>}
      </div></div>
    </>
  );
}

export default function Page() {
  return <AdminShell perm="content"><Suspense><Import /></Suspense></AdminShell>;
}
