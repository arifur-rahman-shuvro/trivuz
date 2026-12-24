"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase";

/** Students often have slow connections, so big pictures are scaled down and saved as WebP. */
async function shrink(file: File) {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1200 / image.width);
  const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(image.width * scale), height: Math.round(image.height * scale) });
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/webp", 0.85));
  return blob && blob.type === "image/webp" && blob.size < file.size ? new File([blob], "picture.webp", { type: blob.type }) : file;
}

/** Uploads a picture and gives back the text to put inside a question. */
export default function ImageUpload() {
  const [snippet, setSnippet] = useState("");
  const [status, setStatus] = useState("");

  async function upload(original: File) {
    setSnippet("");
    const file = await shrink(original).catch(() => original);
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
        <p className="muted">PNG, JPG or WebP. Large pictures are made smaller; the result must be under 1 MB. Put the line you get inside "stimulus", "question" or "explanation".</p>
        <input type="file" accept="image/png,image/jpeg,image/webp" aria-label="Picture" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        {status && <p className="muted" role="status">{status}</p>}
        {snippet && <input className="input font-mono text-sm" readOnly value={snippet} aria-label="Picture line, select to copy" onFocus={(e) => e.target.select()} />}
      </div>
    </details>
  );
}
