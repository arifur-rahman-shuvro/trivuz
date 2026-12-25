"use client";
import Rich from "./Rich";
import type { Note } from "@/lib/notes";

/** Notes grouped by chapter. A blank line in the text starts a new paragraph. */
export default function NoteList({ notes }: { notes: Note[] }) {
  return (
    <>
      {[...new Set(notes.map((n) => n.where))].sort().map((where) => (
        <section key={where} className="card">
          <h2 className="font-semibold">{where}</h2>
          {notes.filter((n) => n.where === where).map((n) => (
            <details key={n.id} className="border-t" style={{ borderColor: "var(--line)" }}>
              <summary className="cursor-pointer min-h-11 content-center">{n.title}</summary>
              <div className="space-y-2 pb-2">{n.body.split(/\n\s*\n/).map((p, i) => <div key={i} className="whitespace-pre-wrap"><Rich text={p} /></div>)}</div>
            </details>
          ))}
        </section>
      ))}
    </>
  );
}
