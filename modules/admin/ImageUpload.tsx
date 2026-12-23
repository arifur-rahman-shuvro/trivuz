"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase";

/** Uploads a picture and gives back the text to put inside a question. */
export default function ImageUpload() {
  const [snippet, setSnippet] = useState("");
  const [status, setStatus] = useState("");

  async function upload(file: File) {
    setSnippet("");
    if (file.size > 1048576) return setStatus("The picture must be under 1 MB.");
    setStatus("Uploading…");
    const name = `${crypto.randomUUID()}.${file.type.split("/")[1]}`;
    const { error } = await supabase.storage.from("question-images").upload(name, file, { contentType: file.type });
    if (error) return setStatus(error.message);
    setSnippet(`![figure](${supabase.storage.from("question-images").getPublicUrl(name).data.publicUrl})`);
    setStatus("");
  }

  return (
    <details className="card">
      <summary className="cursor-pointer min-h-11 content-center font-semibold">Add a picture to a question</summary>
      <div className="space-y-2">
        <p className="muted">PNG, JPG or WebP under 1 MB. Put the line you get inside "stimulus", "question" or "explanation".</p>
        <input type="file" accept="image/png,image/jpeg,image/webp" aria-label="Picture" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        {status && <p className="muted" role="status">{status}</p>}
        {snippet && <input className="input font-mono text-sm" readOnly value={snippet} aria-label="Picture line, select to copy" onFocus={(e) => e.target.select()} />}
      </div>
    </details>
  );
}
