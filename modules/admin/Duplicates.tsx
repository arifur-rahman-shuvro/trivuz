"use client";
import { useEffect, useState } from "react";
import { bankTexts } from "@/lib/bank";
import { nearDuplicates, type Match, type Similar } from "@/lib/similar";
import { rpc } from "@/lib/supabase";
import Rich from "@/ui/Rich";

/** Pairs of live questions that read almost the same. */
export default function Duplicates({ reviewer, onChange }: { reviewer: boolean; onChange: () => void }) {
  const [found, setFound] = useState<{ pairs: Match[]; byId: Map<string, Similar> } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    bankTexts().then((bank) => setFound({ pairs: nearDuplicates(bank).sort((a, b) => b.score - a.score), byId: new Map(bank.map((q) => [q.id, q])) }), (e) => setError(e.message));
  }, []);

  const drop = (m: Match) => setFound((f) => f && { ...f, pairs: f.pairs.filter((x) => x !== m) });
  async function archive(id: string) {
    setError("");
    try {
      await rpc("admin_review", { p_ids: [id], p_action: "archive" });
      setFound((f) => f && { ...f, pairs: f.pairs.filter((x) => x.a !== id && x.b !== id) });
      onChange();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <section className="card space-y-2" aria-label="Near duplicates">
      <h2 className="font-semibold">Near duplicates{found && ` (${found.pairs.length})`}</h2>
      {error && <p className="error" role="alert">{error}</p>}
      {!found && !error && <p className="muted" role="status">Comparing all questions…</p>}
      {found?.pairs.length === 0 && <p className="muted">No near duplicates found.</p>}
      {found?.pairs.slice(0, 30).map((m) => (
        <div key={m.a + m.b} className="border-t pt-2 space-y-2" style={{ borderColor: "var(--line)" }}>
          <p className="muted">{Math.round(m.score * 100)}% alike</p>
          <div className="grid gap-2 lg:grid-cols-2">
            {[m.b, m.a].map((id) => {
              const q = found.byId.get(id)!;
              return (
                <div key={id} className="studio-row flex-col">
                  <p className="font-medium"><Rich text={q.stem} /></p>
                  <p className="muted">{q.options.join(" · ")}</p>
                  {reviewer && <button className="btn" onClick={() => archive(id)}>Archive this one</button>}
                </div>
              );
            })}
          </div>
          <button className="btn" onClick={() => drop(m)}>Keep both</button>
        </div>
      ))}
    </section>
  );
}
