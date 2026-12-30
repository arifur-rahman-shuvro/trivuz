/* eslint-disable @next/next/no-img-element */
"use client";
import { useState } from "react";
import { rpc } from "@/lib/supabase";
import { Glyph, PATHS } from "@/modules/play/parts";

export default function ProblemForm() {
  const [text, setText] = useState("");
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <details className="tp-card ms-fold">
      <summary>Report a problem or send feedback</summary>
      <img className="ms-mega" src="/myspace/feedback.webp" alt="" width={170} height={127} loading="lazy" />
      <form className="space-y-2" onSubmit={async (e) => {
        e.preventDefault();
        try {
          await rpc("report_problem", { p_message: text, p_page: "my space" });
          setText("");
          setStatus({ ok: true, text: "Sent. Thank you." });
        } catch (err) {
          setStatus({ ok: false, text: (err as Error).message });
        }
      }}>
        <label className="block">What happened?<textarea className="input" placeholder="Tell us about the issue…" rows={3} minLength={5} maxLength={1000} required value={text} onChange={(e) => setText(e.target.value)} /></label>
        <button className="tp-cta"><Glyph d={PATHS.send} /> Send</button>
        {status && <p className={status.ok ? "success" : "error"} role="status">{status.text}</p>}
      </form>
    </details>
  );
}
