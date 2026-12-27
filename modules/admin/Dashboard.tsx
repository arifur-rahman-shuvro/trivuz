"use client";
import Skeleton from "@/ui/Skeleton";
import Link from "next/link";
import { useEffect, useState } from "react";
import AdminShell from "@/shell/AdminShell";
import { useMe } from "@/shell/Shell";
import { rpc } from "@/lib/supabase";
import { can, ROLE_LABELS } from "@/lib/roles";

type Overview = {
  users: number; new_users: number; active_today: number; active_week: number; published: number; drafts: number; archived: number; reports: number; exams: number;
  answers: { day: string; n: number }[];
  thin_topics: { id: string; name: string; n: number }[];
  weak_questions: { id: string; topic_id: string; stem: string; total: number; percent: number; check_key: boolean }[];
  duplicates: { topic_id: string; stem: string; n: number }[];
};

function Dashboard() {
  const me = useMe();
  const [d, setD] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { rpc<Overview>("admin_overview").then(setD, (e) => setError(e.message)); }, []);
  if (!d) return error ? <p className="error">{error}</p> : <Skeleton />;

  const content = can(me.role, "content");
  const peak = Math.max(1, ...d.answers.map((a) => a.n));
  const stat = (label: string, value: number, note?: string) => (
    <div className="card"><div className="muted">{label}</div><div className="text-2xl font-bold">{value}</div>{note && <div className="muted">{note}</div>}</div>
  );
  const todo = [
    can(me.role, "review") && d.drafts > 0 && { href: "/admin/review", text: `${d.drafts} ${d.drafts === 1 ? "draft" : "drafts"} waiting for review` },
    content && d.reports > 0 && { href: "/admin/reports", text: `${d.reports} open ${d.reports === 1 ? "report" : "reports"} from students` },
  ].filter((x) => !!x);

  return (
    <>
      <div>
        <h1 className="wide-main text-2xl font-bold">Dashboard</h1>
        <p className="muted">{me.display_name} · {ROLE_LABELS[me.role]}</p>
      </div>

      {todo.map((t) => <Link key={t.href} href={t.href} className="card block chip-on font-semibold">{t.text} →</Link>)}

      <div className="flex gap-2 overflow-x-auto">
        {content && <Link href="/admin/import" className="btn btn-primary whitespace-nowrap">+ Add questions</Link>}
        {content && <Link href="/admin/curriculum" className="btn whitespace-nowrap">Curriculum</Link>}
        {can(me.role, "exams") && <Link href="/admin/exams" className="btn whitespace-nowrap">New exam</Link>}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {stat("Users", d.users, `+${d.new_users} this week`)}
        {stat("Active today", d.active_today, `${d.active_week} this week`)}
        {stat("Published", d.published, `${d.drafts} draft · ${d.archived} archived`)}
        {stat("Exams", d.exams, `${d.reports} open reports`)}
      </div>

      <section className="card">
        <h2 className="font-semibold mb-2">Answers in the last 14 days</h2>
        <div className="flex items-end gap-1 h-28" role="img" aria-label={d.answers.map((a) => `${a.day}: ${a.n}`).join(", ")}>
          {d.answers.map((a) => <div key={a.day} title={`${a.day}: ${a.n}`} className="flex-1 rounded-t" style={{ height: `${Math.max(2, (100 * a.n) / peak)}%`, background: a.n ? "var(--accent)" : "var(--soft)" }} />)}
        </div>
        <div className="flex justify-between muted"><span>{d.answers[0]?.day.slice(5)}</span><span>peak {peak === 1 && !d.answers.some((a) => a.n) ? 0 : peak}</span><span>today</span></div>
      </section>

      {content && (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="card">
            <h2 className="font-semibold">Questions to check</h2>
            <p className="muted">Most students miss these (from 10 answers).</p>
            {!d.weak_questions.length && <p className="muted mt-2 empty">Nothing to check yet.</p>}
            {d.weak_questions.map((q) => (
              <Link key={q.id} href={`/admin/questions?topic=${q.topic_id}&q=${q.id}`} className="block py-2 border-t mt-2" style={{ borderColor: "var(--line)" }}>
                {q.stem}<span className="muted block">{q.percent}% correct of {q.total}{q.check_key && " · ⚠ a wrong option wins, check the answer key"}</span>
              </Link>
            ))}
          </section>
          <section className="card">
            <h2 className="font-semibold">Topics that need questions</h2>
            <p className="muted">Fewer than 10 published.</p>
            {!d.thin_topics.length && <p className="muted mt-2">Every topic has at least 10.</p>}
            {d.thin_topics.filter((t) => t.name !== "Removed").map((t) => (
              <Link key={t.id} href={`/admin/import?topic=${t.id}`} className="flex justify-between gap-3 min-h-11 items-center border-t" style={{ borderColor: "var(--line)" }}><span>{t.name}</span><b>{t.n}</b></Link>
            ))}
          </section>
          {d.duplicates.length > 0 && (
            <section className="card">
              <h2 className="font-semibold">Possible duplicates</h2>
              {d.duplicates.map((x) => <Link key={x.topic_id + x.stem} href={`/admin/questions?topic=${x.topic_id}`} className="block py-2 border-t" style={{ borderColor: "var(--line)" }}>{x.stem}<span className="muted block">{x.n} questions share this wording</span></Link>)}
            </section>
          )}
        </div>
      )}
    </>
  );
}

export default function Page() {
  return <AdminShell><Dashboard /></AdminShell>;
}
