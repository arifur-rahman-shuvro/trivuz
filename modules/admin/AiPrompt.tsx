"use client";
import { useEffect, useState } from "react";
import type { Subject } from "@/lib/curriculum";
import type { TopicPath } from "@/lib/import";
import { aiPrompt } from "@/lib/prompt";

/** Copies instructions for an outside AI. The app itself calls no AI. */
export default function AiPrompt({ tree, path }: { tree: Subject[]; path: TopicPath | null }) {
  const [level, setLevel] = useState<"SSC" | "HSC">("SSC");
  const [extra, setExtra] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { try { setExtra(localStorage.getItem("ai-extra") ?? ""); } catch {} }, []);
  const text = aiPrompt(path ? (path.level as "SSC" | "HSC") : level, path, tree.filter((s) => !s.archived), extra);
  useEffect(() => setCopied(false), [text]);

  return (
    <section className="card space-y-2">
      <h2 className="font-semibold">2. Make the JSON with an AI</h2>
      <p className="muted">Copy this prompt into the AI you use, attach photos or a PDF of the pages, then paste its JSON below. Always check the answers in the preview.</p>
      {!path && (
        <label className="block">Level
          <select className="input" value={level} onChange={(e) => setLevel(e.target.value as "SSC" | "HSC")}><option>SSC</option><option>HSC</option></select>
        </label>
      )}
      <label className="block">Your own instructions (optional, saved on this device)
        <textarea className="input" rows={2} maxLength={2000} value={extra} onChange={(e) => { setExtra(e.target.value); try { localStorage.setItem("ai-extra", e.target.value); } catch {} }} />
      </label>
      <button className="btn btn-primary w-full" onClick={async () => { try { await navigator.clipboard.writeText(text); setCopied(true); setError(""); } catch { setError("Copy failed. Open the prompt below, select it and copy."); } }}>{copied ? "Copied ✓" : "Copy prompt for AI"}</button>
      {error && <p className="error" role="alert">{error}</p>}
      <details>
        <summary className="cursor-pointer min-h-11 content-center muted">See the prompt</summary>
        <pre tabIndex={0} aria-label="AI prompt" className="overflow-auto max-h-72 text-sm rounded-lg p-3 whitespace-pre-wrap" style={{ background: "var(--soft)" }}>{text}</pre>
      </details>
    </section>
  );
}
