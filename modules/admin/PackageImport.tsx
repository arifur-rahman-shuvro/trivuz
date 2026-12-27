"use client";
import { useEffect, useMemo, useState } from "react";
import { failed, readPackage, sha256, toPayload, type Asset, type Item, type Package } from "@/lib/package";
import { rpc, supabase } from "@/lib/supabase";
import { bankTexts } from "@/lib/bank";
import { nearDuplicates } from "@/lib/similar";
import Rich from "@/ui/Rich";
import { Fix } from "./ProblemCard";
import type { Raw } from "@/lib/import";
import { Zoom } from "@/ui/Zoom";

type Note = { item: string; message: string; block?: number; q?: number };
type Result = { valid: number; inserted: number; errors: Note[]; duplicates: Note[]; created: string[]; reused_id?: boolean };
type Batch = { id: string; package_id: string; created_at: string; questions: number; skipped: number; duplicates: number; pictures: number; status: string; removed: number | null; archived: number | null };
type Picked = { json?: File; zip?: File };

const BUCKET_LIMIT = 1048576;
const kb = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.ceil(n / 1024)} KB`);
/** The stored name comes from the content, so it is known before uploading and packages never overwrite each other. */
const path = (a: Asset) => `pkg/${a.hash}.${a.bytes.length > BUCKET_LIMIT ? "webp" : a.type.split("/")[1]}`;
const publicUrl = (a: Asset) => supabase.storage.from("question-images").getPublicUrl(path(a)).data.publicUrl;

/** Only a picture over the storage limit is redrawn, so small labels stay sharp in all the others. */
async function fit(a: Asset): Promise<Blob> {
  const blob = new Blob([a.bytes], { type: a.type });
  if (a.bytes.length <= BUCKET_LIMIT) return blob;
  const image = await createImageBitmap(blob);
  for (const [width, quality] of [[2000, 0.9], [1600, 0.85], [1200, 0.8]]) {
    const scale = Math.min(1, width / image.width);
    const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(image.width * scale), height: Math.round(image.height * scale) });
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
    const out = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/webp", quality));
    if (out && out.type === "image/webp" && out.size <= BUCKET_LIMIT) return out;
  }
  throw new Error(`"${a.file}" is still over 1 MB after making it smaller.`);
}

/** Four at a time. A file that is already there is the same content, so that counts as done. */
async function upload(pictures: Asset[], progress: (done: number) => void) {
  let next = 0, done = 0;
  const worker = async () => {
    while (next < pictures.length) {
      const a = pictures[next++];
      const blob = await fit(a);
      const { error } = await supabase.storage.from("question-images").upload(path(a), blob, { contentType: blob.type, cacheControl: "31536000" });
      if (error && !/exist|duplicate/i.test(error.message)) throw new Error(`Could not upload "${a.file}": ${error.message}`);
      progress(++done);
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
}

export default function PackageImport({ reviewer, onImported }: { reviewer: boolean; onImported: () => void }) {
  const [picked, setPicked] = useState<Picked>({});
  const [pkg, setPkg] = useState<Package | null>(null);
  const [json, setJson] = useState("");
  const [sizes, setSizes] = useState<Map<string, string>>(new Map());
  const [skip, setSkip] = useState<Set<number>>(new Set());
  const [result, setResult] = useState<Result | null>(null);
  const [publish, setPublish] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [shown, setShown] = useState(20);
  const [notes, setNotes] = useState<Map<number, string[]>>(new Map());
  const [copies, setCopies] = useState<number[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);

  const load = () => supabase.from("import_batches").select("*").order("created_at", { ascending: false }).limit(30).then(({ data }) => setBatches((data as Batch[]) ?? []));
  useEffect(() => { load(); }, []);
  const urls = useMemo(() => new Map((pkg?.assets ?? []).map((a) => [a.id, URL.createObjectURL(new Blob([a.bytes], { type: a.type }))])), [pkg]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);

  function choose(files: FileList | null) {
    const next = { ...picked };
    for (const f of Array.from(files ?? [])) {
      if (f.name.toLowerCase().endsWith(".zip")) next.zip = f;
      else if (f.name.toLowerCase().endsWith(".json")) next.json = f;
      else return setError(`"${f.name}" is not a .json or .zip file.`);
    }
    setPicked(next); setPkg(null); setResult(null); setError("");
  }

  /** Reads the files here, then asks the server to try the import without saving anything. */
  async function check(text: string, skipped = new Set<number>()) {
    if (!picked.zip) return;
    setBusy("Checking…"); setError(""); setResult(null);
    try {
      const next = await readPackage(text, await picked.zip.arrayBuffer());
      const seen = new Map<string, string>(), bad = new Set<string>();
      for (const a of next.assets) {
        try {
          const image = await createImageBitmap(new Blob([a.bytes], { type: a.type }));
          seen.set(a.id, `${image.width}×${image.height} · ${kb(a.bytes.length)}`);
          if (image.width < 200) next.warnings.push(`"${a.file}" is small (${image.width} px wide). Check that the labels can be read.`);
          image.close();
        } catch {
          bad.add(a.id);
        }
      }
      for (const item of next.items) for (const { asset } of item.assets) if (bad.has(asset.id)) item.issues.push({ level: "error", message: `"${asset.file}" is damaged.` });
      setBusy("Looking for near duplicates…");
      const incoming = next.items.map((i) => ({ id: String(i.n), stem: String(i.question.question ?? ""), stimulus: String(i.question.stimulus ?? ""), statements: Array.isArray(i.question.statements) ? i.question.statements.map(String) : [], options: Array.isArray(i.question.options) ? i.question.options.map(String) : [] }));
      const bank = await bankTexts();
      const stems = new Map([...bank, ...incoming].map((q) => [q.id, q.stem]));
      for (const m of nearDuplicates(incoming, bank)) {
        next.items[Number(m.a) - 1].issues.push({ level: "warning", message: `${Math.round(m.score * 100)}% like ${Number(m.b) ? `question ${m.b} in this package` : "one already in the bank"}: “${stems.get(m.b)!.slice(0, 120)}”. Skip it if it is the same.` });
      }
      setPkg(next); setJson(text); setSizes(seen); setSkip(skipped); setShown(20);
      await dryRun(next, skipped);
    } catch (e) {
      setError((e as Error).message);
      setPkg(null);
    }
    setBusy("");
  }

  /** The server check runs only once every question still included is free of errors. */
  async function dryRun(next: Package, skipped: Set<number>) {
    setResult(null); setNotes(new Map()); setCopies([]);
    if (next.errors.length || next.items.some((i) => !skipped.has(i.n) && failed(i)) || skipped.size === next.items.length) return;
    const r = await send(next, skipped, true);
    setResult(r);
    // The server names questions by their place in what was sent; put each note on its own question.
    const { order } = toPayload(next, skipped, publicUrl);
    const found = new Map<number, string[]>(), twins: number[] = [];
    for (const [list, duplicate] of [[r.errors, false], [r.duplicates, true]] as const) {
      for (const note of list) {
        const n = order[(note.block ?? 0) - 1]?.[(note.q ?? 0) - 1];
        if (!n) continue;
        if (duplicate) twins.push(n);
        found.set(n, [...(found.get(n) ?? []), duplicate ? "Already in the question bank (it will be left out)." : note.message]);
      }
    }
    setNotes(found); setCopies(twins);
    if (r.errors.length) setFilter("errors");
  }
  async function send(next: Package, skipped: Set<number>, dry: boolean) {
    const { payload, pictures } = toPayload(next, skipped, publicUrl);
    return rpc<Result>("admin_import_package", {
      p_payload: payload, p_publish: reviewer && publish, p_dry_run: dry, p_package: next.id,
      p_fingerprint: await sha256(JSON.stringify(payload)), p_skipped: skipped.size, p_pictures: pictures.length,
    });
  }

  async function reskip(skipped: Set<number>) {
    setSkip(skipped); setError(""); setBusy("Checking…");
    try { await dryRun(pkg!, skipped); } catch (e) { setError((e as Error).message); }
    setBusy("");
  }

  async function approve() {
    const { pictures } = toPayload(pkg!, skip, publicUrl);
    setError(""); setBusy("Uploading pictures…");
    try {
      // Pictures go first: if one fails, no question is added and trying again is safe.
      await upload(pictures, (done) => setBusy(`Uploading pictures ${done}/${pictures.length}…`));
      setBusy("Adding questions…");
      const r = await send(pkg!, skip, false);
      setResult(r);
      if (r.inserted) { setPicked({}); setPkg(null); load(); onImported(); }
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy("");
  }

  function save(n: number, value: Raw) {
    const data = JSON.parse(json.replace(/^\uFEFF/, ""));
    let at = 0;
    for (const block of data.blocks) if (Array.isArray(block?.questions)) for (let i = 0; i < block.questions.length; i++) if (++at === n) block.questions[i] = value;
    check(JSON.stringify(data), skip);
  }
  const remove = (numbers: number[]) => reskip(new Set([...skip, ...numbers]));

  async function undo(b: Batch) {
    if (!confirm(`Undo "${b.package_id}"? Questions nobody has used are deleted; the rest are archived.`)) return;
    setError("");
    try { await rpc("admin_rollback_batch", { p_batch: b.id }); load(); onImported(); } catch (e) { setError((e as Error).message); }
  }

  const bad = pkg?.items.filter((i) => !skip.has(i.n) && failed(i)) ?? [];
  const wrong = (i: Item) => failed(i) || notes.has(i.n);
  const warned = pkg?.items.filter((i) => i.issues.some((x) => x.level === "warning")) ?? [];
  const list = !pkg ? [] : filter === "errors" ? pkg.items.filter((i) => wrong(i) && !skip.has(i.n)) : filter === "warnings" ? warned : filter === "deleted" ? pkg.items.filter((i) => skip.has(i.n)) : pkg.items;
  const ready = !!pkg && !!result && !result.inserted && !result.errors.length && result.valid > 0 && !bad.length;

  const card = (item: Item) => {
    const q = item.question, options = Array.isArray(q.options) ? q.options.map(String) : [];
    const topic = [item.block.subject, item.block.chapter, q.topic ?? item.block.topic, q.subtopic].filter(Boolean).join(" › ");
    return (
      <article key={item.n} className="border-t pt-2 space-y-1" style={{ borderColor: "var(--line)", opacity: skip.has(item.n) ? 0.55 : 1 }}>
        <p className="muted">{[topic, String(q.difficulty ?? "")].filter(Boolean).join(" · ")}</p>
        {item.issues.map((x, i) => <p key={i} className={x.level === "error" ? "error" : "muted"}>{x.level === "error" ? "Error: " : "Check: "}{x.message}</p>)}
        {notes.get(item.n)?.map((m, i) => <p key={`s${i}`} className="error">{m}</p>)}
        {!!q.stimulus && <div className="muted"><Rich text={String(q.stimulus)} /></div>}
        <div className="font-medium">{item.n}. <Rich text={String(q.question ?? "")} /></div>
        {Array.isArray(q.statements) && q.statements.map((s, i) => <div key={i} className="pl-4"><Rich text={String(s)} /></div>)}
        <ul className="pl-4">{options.map((o, i) => { const right = String(q.answer).toUpperCase() === "ABCDEF"[i]; return <li key={i} className={right ? "success font-semibold" : ""}>{"ABCDEF"[i]}. <Rich text={o} />{right && " ✓"}</li>; })}</ul>
        {!!q.explanation && <div className="muted"><Rich text={String(q.explanation)} /></div>}
        {item.assets.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {item.assets.map(({ asset, role, option, caption }, i) => (
              <figure key={i} className="max-w-[240px]">
                <Zoom src={urls.get(asset.id)!} alt={caption || asset.file}><img src={urls.get(asset.id)} alt={caption || asset.file} loading="lazy" className="max-h-40 rounded-lg" /></Zoom>
                <figcaption className="muted">{role}{option && ` ${option}`}{caption && `: ${caption}`} · {sizes.get(asset.id)}</figcaption>
              </figure>
            ))}
          </div>
        )}
        {skip.has(item.n)
          ? <button className="btn" disabled={!!busy} onClick={() => { const next = new Set(skip); next.delete(item.n); reskip(next); }}>Put back</button>
          : <Fix q={q} busy={!!busy} onSave={(value) => save(item.n, value)} onDelete={() => remove([item.n])} />}
      </article>
    );
  };

  return (
    <>
      <section className="card space-y-2">
        <h2 className="font-semibold">Upload the two files</h2>
        <label className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); choose(e.dataTransfer.files); }}>
          <span className="font-medium">Drop both files here, or tap to choose</span>
          <span className="muted">TRIVUZ-Questions.json and TRIVUZ-Assets.zip</span>
          <input type="file" multiple accept=".json,.zip,application/json,application/zip" className="sr-only" aria-label="Choose the JSON and ZIP files" onChange={(e) => { choose(e.target.files); e.target.value = ""; }} />
        </label>
        {(["json", "zip"] as const).map((k) => (
          <p key={k} className="flex items-center gap-2 min-h-11">
            <span className="flex-1 min-w-0 break-all">{picked[k] ? <>{picked[k]!.name} <span className="muted">{kb(picked[k]!.size)}</span></> : <span className="muted">{k === "json" ? "JSON" : "ZIP"} file not chosen</span>}</span>
            {picked[k] && <button className="btn" disabled={!!busy} onClick={() => { setPicked({ ...picked, [k]: undefined }); setPkg(null); setResult(null); }} aria-label={`Remove the ${k.toUpperCase()} file`}>Remove</button>}
          </p>
        ))}
        {reviewer ? (
          <label className="flex items-center gap-2 min-h-11"><input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} />Publish now (turn off to save as draft and review first)</label>
        ) : <p className="muted">Your questions are saved as drafts. A reviewer publishes them.</p>}
        <button className="btn w-full" disabled={!!busy || !picked.json || !picked.zip} onClick={async () => check(await picked.json!.text())}>Check package</button>
        {busy && <p className="muted" role="status">{busy}</p>}
        {error && <p className="error" role="alert">{error}</p>}
        {result && result.inserted > 0 && (
          <div className="success" role="status">
            <p>{result.inserted} questions added{reviewer && publish ? " and published" : " as drafts"}{skip.size > 0 && `, ${skip.size} deleted`}{result.duplicates.length > 0 && `, ${result.duplicates.length} duplicates left out`}.</p>
            <a className="underline" href="/admin/questions">Open the question list</a>
          </div>
        )}
      </section>

      {pkg && (
        <section className="card space-y-2" aria-label="Review">
          <h2 className="font-semibold">Review “{pkg.id}”</h2>
          <p className="muted">{pkg.items.length} questions · {pkg.items.filter((i) => !failed(i)).length} without errors · {warned.length} to check · {pkg.assets.length} pictures ({kb(pkg.assets.reduce((n, a) => n + a.bytes.length, 0))}), {pkg.unused.length} unused · {skip.size} deleted</p>
          {pkg.errors.map((m, i) => <p key={i} className="error" role="alert">{m}</p>)}
          {pkg.warnings.map((m, i) => <p key={i} className="muted">Check: {m}</p>)}
          {result?.reused_id && <p className="error">This package ID was used before with different questions.</p>}
          {!!result?.created?.length && <p className="muted"><b>Will be created in Curriculum:</b> {result.created.join(", ")}</p>}
          {result && result.errors.length > 0 && <div className="error" role="alert"><b>The server found problems.</b> They are marked on the questions below.<ul>{result.errors.filter((n) => !n.q).map((n, i) => <li key={i}>{n.item}: {n.message}</li>)}</ul></div>}
          {copies.length > 0 && (
            <div className="space-y-2">
              <p className="muted">{copies.length} already in the question bank. They will be left out.</p>
              <button className="btn" disabled={!!busy} onClick={() => remove(copies)}>Delete the {copies.length} duplicates</button>
            </div>
          )}
          {bad.length > 0 && !pkg.errors.length && (
            <div className="space-y-2">
              <p className="error">{bad.length} {bad.length === 1 ? "question has" : "questions have"} errors. Edit them, or delete them to import the rest.</p>
              <button className="btn" disabled={!!busy} onClick={() => remove(bad.map((i) => i.n))}>Delete the {bad.length} with errors</button>
            </div>
          )}
          <button className="btn btn-primary w-full" disabled={!!busy || !ready} onClick={approve}>{ready ? `Approve and add ${result!.valid} ${result!.valid === 1 ? "question" : "questions"}` : "Approve and add"}</button>
          <div className="flex gap-1 overflow-x-auto" role="group" aria-label="Show">
            {[["all", "All"], ["errors", "Problems"], ["warnings", "To check"], ["deleted", "Deleted"]].map(([v, l]) => (
              <button key={v} className={`btn whitespace-nowrap !px-3 ${filter === v ? "chip-on" : ""}`} aria-pressed={filter === v} onClick={() => { setFilter(v); setShown(20); }}>{l}</button>
            ))}
          </div>
          {list.slice(0, shown).map(card)}
          {list.length === 0 && <p className="muted empty">Nothing here.</p>}
          {list.length > shown && <button className="btn w-full" onClick={() => setShown(shown + 20)}>Show more ({list.length - shown})</button>}
        </section>
      )}

      {batches.length > 0 && (
        <section className="card space-y-2">
          <h2 className="font-semibold">Import history</h2>
          <ul>
            {batches.map((b) => (
              <li key={b.id} className="flex items-center gap-2 border-t py-2" style={{ borderColor: "var(--line)" }}>
                <div className="flex-1 min-w-0">
                  <p className="font-medium break-all">{b.package_id}</p>
                  <p className="muted">{new Date(b.created_at).toLocaleString()} · {b.questions} added · {b.pictures} pictures{b.skipped > 0 && ` · ${b.skipped} skipped`}{b.duplicates > 0 && ` · ${b.duplicates} duplicates`}{b.status === "rolled_back" && ` · undone (${b.removed} deleted, ${b.archived} archived)`}</p>
                </div>
                {reviewer && b.status === "completed" && <button className="btn btn-danger" onClick={() => undo(b)}>Undo</button>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
