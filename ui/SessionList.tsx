import Link from "next/link";

export type SessionRow = { id: string; mode: string; created_at: string; finished: boolean; total: number; answered: number; correct: number | null };

export default function SessionList({ rows }: { rows: SessionRow[] }) {
  return (
    <ul className="cards-grid">
      {rows.map((r) => (
        <li key={r.id}>
          <Link href={`/session?id=${r.id}`} className="card flex justify-between gap-3">
            <span>
              <b>{r.mode === "tutor" ? "Tutor" : "Timed"}</b> · {r.total} questions
              <span className="muted block">{new Date(r.created_at).toLocaleString()}</span>
            </span>
            <span className="text-right">{r.finished ? `${r.correct}/${r.total}` : "Resume"}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
