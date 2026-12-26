"use client";
import { useEffect, useMemo, useState } from "react";
import type { Subject } from "@/lib/curriculum";
import type { TopicPath } from "@/lib/import";
import { aiPrompt, type ExamContext } from "@/lib/prompt";

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

export default function AiPrompt({ tree, path }: { tree: Subject[]; path: TopicPath | null }) {
  const [context, setContext] = useState<ExamContext>({
    exam: path?.level ?? "SSC",
    subject: path?.subject ?? "",
    paper: path?.paper == null ? "" : String(path.paper),
    chapter: path?.chapter ?? "",
    topic: path?.topic ?? "",
  });
  const [extra, setExtra] = useState("");
  const [copied, setCopied] = useState(false);
  const [contextCopied, setContextCopied] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    try { setExtra(localStorage.getItem("ai-extra") ?? ""); } catch {}
  }, []);

  useEffect(() => {
    if (!path) return;
    setContext({
      exam: path.level ?? "",
      subject: path.subject ?? "",
      paper: path.level?.trim().toUpperCase() === "SSC" || path.paper == null ? "" : String(path.paper),
      chapter: path.chapter ?? "",
      topic: path.topic ?? "",
    });
  }, [path]);

  const availableSubjects = useMemo(() => tree.filter((s) => !s.archived), [tree]);
  const isSsc = context.exam.trim().toUpperCase() === "SSC";
  const prompt = useMemo(() => aiPrompt(context, availableSubjects, extra), [context, availableSubjects, extra]);

  const update = (key: keyof ExamContext, value: string) => {
    setContext((current) => ({ ...current, [key]: value, ...(key === "exam" && value.trim().toUpperCase() === "SSC" ? { paper: "" } : {}) }));
    setCopied(false);
    setContextCopied(false);
  };

  const contextText = [
    `EXAM: ${context.exam}`,
    `SUBJECT: ${context.subject}`,
    `PAPER: ${isSsc ? "N/A (not applicable for SSC)" : context.paper}`,
    `CHAPTER: ${context.chapter}`,
    `TOPIC: ${context.topic}`,
  ].join("\n");

  const copy = async (value: string, kind: "prompt" | "context") => {
    try {
      await navigator.clipboard.writeText(value);
      if (kind === "prompt") setCopied(true);
      else setContextCopied(true);
      setError("");
    } catch {
      setError("Copy failed. Select the text from the preview and copy it manually.");
    }
  };

  const downloadPdf = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      setError("PDF window was blocked. Allow pop-ups for this site and try again.");
      return;
    }
    const safePrompt = escapeHtml(prompt);
    printWindow.document.open();
    printWindow.document.write(`<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>Trivuz AI Question Extraction Prompt v5</title>
<style>
  @page { size: A4; margin: 16mm 15mm; }
  * { box-sizing: border-box; }
  body { margin: 0; color: #171717; font-family: Arial, "Noto Sans Bengali", sans-serif; }
  h1 { margin: 0 0 5mm; font-size: 17pt; }
  p { margin: 0 0 8mm; color: #555; font-size: 9pt; }
  pre { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; font-family: Arial, "Noto Sans Bengali", sans-serif; font-size: 8.5pt; line-height: 1.48; }
</style>
</head>
<body>
<h1>TRIVUZ — AI Question Extraction Prompt</h1>
<p>Version 5.0 · Generated from the current Exam Context and curriculum catalogue.</p>
<pre>${safePrompt}</pre>
<script>window.onload = () => setTimeout(() => window.print(), 350);</script>
</body>
</html>`);
    printWindow.document.close();
    setError("Print dialog opened. Choose “Save as PDF” as the destination to download the prompt.");
  };

  return (
    <section className="card space-y-3">
      <div>
        <h2 className="font-semibold">2. Configure the AI question prompt</h2>
        <p className="muted mt-1">Fill in the exam context, copy it separately when needed, or generate the complete prompt as a PDF. Leave any field blank and the AI will identify it from your uploaded resources.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block">Exam
          <input className="input mt-1" value={context.exam} onChange={(e) => update("exam", e.target.value)} placeholder="SSC / HSC" />
        </label>
        <label className="block">Subject
          <input className="input mt-1" value={context.subject} onChange={(e) => update("subject", e.target.value)} placeholder="e.g. Chemistry" />
        </label>
        <label className="block">Paper
          <input className="input mt-1" value={isSsc ? "" : context.paper} onChange={(e) => update("paper", e.target.value)} placeholder={isSsc ? "Not applicable for SSC" : "1 / 2 / leave blank"} disabled={isSsc} aria-describedby={isSsc ? "paper-ssc-hint" : undefined} />
          {isSsc && <span id="paper-ssc-hint" className="muted mt-1 block text-xs">SSC-এর জন্য Paper প্রযোজ্য নয়।</span>}
        </label>
        <label className="block">Chapter
          <input className="input mt-1" value={context.chapter} onChange={(e) => update("chapter", e.target.value)} placeholder="Chapter name or number" />
        </label>
        <label className="block sm:col-span-2">Topic
          <input className="input mt-1" value={context.topic} onChange={(e) => update("topic", e.target.value)} placeholder="Leave blank for automatic topic identification" />
        </label>
      </div>

      <button type="button" className="btn w-full" onClick={() => copy(contextText, "context")}>
        {contextCopied ? "Context copied ✓" : "Copy exam context"}
      </button>

      <label className="block">Additional instructions (optional, saved on this device)
        <textarea className="input mt-1" rows={2} maxLength={2000} value={extra} onChange={(e) => { setExtra(e.target.value); try { localStorage.setItem("ai-extra", e.target.value); } catch {} }} />
      </label>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button type="button" className="btn btn-primary w-full" onClick={() => copy(prompt, "prompt")}>
          {copied ? "Prompt copied ✓" : "Copy full AI prompt"}
        </button>
        <button type="button" className="btn w-full" onClick={downloadPdf}>
          Download prompt PDF
        </button>
      </div>

      {error && <p className="muted text-sm" role="status">{error}</p>}

      <details>
        <summary className="cursor-pointer min-h-11 content-center muted">Preview full generated prompt</summary>
        <pre tabIndex={0} aria-label="Generated AI prompt" className="overflow-auto max-h-96 text-sm rounded-lg p-3 whitespace-pre-wrap" style={{ background: "var(--soft)" }}>{prompt}</pre>
      </details>
    </section>
  );
}
