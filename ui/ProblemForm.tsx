"use client";
import { useState } from "react";
import { rpc } from "@/lib/supabase";

export default function ProblemForm() {
  const [text, setText] = useState("");
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <details className="card">
      <summary className="cursor-pointer min-h-11 content-center font-semibold">Report a problem or send feedback</summary>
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
        <label className="block">What happened?<textarea className="input" rows={3} minLength={5} maxLength={1000} required value={text} onChange={(e) => setText(e.target.value)} /></label>
        <button className="btn">Send</button>
        {status && <p className={status.ok ? "success" : "error"} role="status">{status.text}</p>}
      </form>
    </details>
  );
}
