"use client";
import { useEffect, useState } from "react";
import { bankTexts } from "@/lib/bank";
import { nearDuplicates, type Match, type Similar } from "@/lib/similar";
import { rpc } from "@/lib/supabase";
import Rich from "@/ui/Rich";

/** Pairs of live questions that read almost the same. */
export default function Duplicates({ reviewer, admin, onChange }: { reviewer: boolean; admin: boolean; onChange: () => void }) {
  const [found, setFound] = useState<{ pairs: Match[]; byId: Map<string, Similar> } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    bankTexts().then((bank) => setFound({ pairs: nearDuplicates(bank).sort((a, b) => b.score - a.score), byId: new Map(bank.map((q) => [q.id, q])) }), (e) => setError(e.message));
  }, []);

  const drop = (m: Match) => setFound((f) => f && { ...f, pairs: f.pairs.filter((x) => x !== m) });
  async function act(ids: string[], remove: boolean) {
    if (remove && !confirm(`Delete ${ids.length === 1 ? "this question" : `${ids.length} questions`} for good? This cannot be undone.`)) return;
    setError("");
    try {
      if (remove) await rpc("admin_delete_questions", { p_ids: ids });
      else await rpc("admin_review", { p_ids: ids, p_action: "archive" });
      setFound((f) => f && { ...f, pairs: f.pairs.filter((x) => !ids.includes(x.a) && !ids.includes(x.b)) });
      onChange();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  // Word for word the same, options too: one of the two can safely go.
  const same = (m: Match) => {
    const options = (id: string) => [...found!.byId.get(id)!.options].map((o) => o.trim().toLowerCase()).sort().join("|");
    return m.score === 1 && options(m.a) === options(m.b);
  };
  const copies = [...new Set(found?.pairs.filter(same).map((m) => m.a) ?? [])].slice(0, 500);

  return (
    <section className="card space-y-2" aria-label="Near duplicates">
      <h2 className="font-semibold">Near duplicates{found && ` (${found.pairs.length})`}</h2>
      {error && <p className="error" role="alert">{error}</p>}
      {!found && !error && <p className="muted" role="status">Comparing all questions…</p>}
      {found?.pairs.length === 0 && <p className="muted">No near duplicates found.</p>}
      {admin && copies.length > 1 && <button className="btn btn-danger" onClick={() => act(copies, true)}>Delete {copies.length} exact copies (one of each stays)</button>}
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
                  <div className="flex flex-wrap gap-2">
                    {admin && <button className="btn btn-danger" onClick={() => act([id], true)}>Delete</button>}
                    {reviewer && <button className="btn" onClick={() => act([id], false)}>Archive</button>}
                  </div>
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
