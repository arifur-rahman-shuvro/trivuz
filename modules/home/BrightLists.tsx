import Link from "next/link";
import { Sprig } from "@/ui/BrightArt";
import { Mark } from "@/ui/BrightArt";
import type { Attempt } from "@/lib/exam";
import type { Tournament } from "@/lib/tournament";

/** null while loading, false if the list could not be fetched. */
export type Loaded<T> = T[] | null | false;

function Skeletons() {
  return <div className="space-y-2" role="status"><span className="sr-only">Loading</span><div className="skeleton h-11" /><div className="skeleton h-11" /></div>;
}

export function TournamentsCard({ items }: { items: Loaded<Tournament> }) {
  if (items === false) return null;
  return (
    <section className="hb-card hb-cups" aria-label="Upcoming tournaments">
      <div className="hb-prize" aria-hidden="true">
        <svg className="hb-orbit" viewBox="0 0 120 110" fill="none" stroke="#fff" strokeLinecap="round">
          <ellipse cx="60" cy="88" rx="54" ry="15" strokeWidth="2" opacity=".9" /><ellipse cx="60" cy="90" rx="42" ry="10" strokeWidth="1.500" opacity=".7" />
          <path d="M14 76C-2 40 40 2 92 16M108 34c16 20 6 44-12 54" strokeWidth="1.500" opacity=".75" />
          <path d="m10 40 2.500 7 7 2.500-7 2.500-2.500 7-2.500-7-7-2.500 7-2.500zM104 2l2 5.500 5.500 2-5.500 2-2 5.500-2-5.500-5.500-2 5.500-2z" fill="#ffe58a" stroke="none" />
          <path d="m24 14 1.500 4 4 1.500-4 1.500-1.500 4-1.500-4-4-1.500 4-1.500zM100 64l1.500 4 4 1.500-4 1.500-1.500 4-1.500-4-4-1.500 4-1.500z" fill="#4d9bff" stroke="none" />
        </svg>
        <Sprig className="hb-s1" />
        <Sprig className="hb-s2" />
        <img src="/home/trophy.webp" alt="" className="hb-bigcup" />
        <span className="hb-cupstar"><Mark name="star" size={19} /></span>
      </div>
      <h2><Mark name="prism" size={24} /> Upcoming tournaments</h2>
      {items === null ? <Skeletons /> : !items.length ? <p className="hb-none">No tournament is coming up.</p> : (
        <ul>
          {items.map((t) => {
            const live = t.status === "running";
            return (
              <li key={t.id}>
                <Link href={`/tournaments/view?id=${t.id}`}>
                  {live ? <Mark name="calendar" size={24} /> : <img src="/home/trophy.webp" alt="" width={22} height={27} />}
                  <b>{t.title}</b>
                  {live ? (
                    <span className="hb-live">
                      <i aria-hidden="true" /> Ongoing
                      <svg width="20" height="14" viewBox="0 0 24 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="8" r="2" fill="currentColor" /><path d="M7.500 4a6 6 0 0 0 0 8M16.500 4a6 6 0 0 1 0 8M4 1.500a10 10 0 0 0 0 13M20 1.500a10 10 0 0 1 0 13" /></svg>
                      {t.registered && <span> · you are in</span>}
                    </span>
                  ) : (
                    <>
                      <Mark name="clock" size={20} />
                      <span className="hb-when">Starts {new Date(t.starts_at).toLocaleString()}{t.registered ? " · you are in" : ""}</span>
                    </>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function ResultsCard({ items }: { items: Loaded<Attempt> }) {
  if (items === false) return null;
  return (
    <section className="hb-card hb-results" aria-label="Recent exam results">
      <div className="hb-row justify-between">
        <h2><Mark name="chart" size={24} /> Recent exam results</h2>
        {!!items?.length && <Link href="/exams#attempts" className="hb-all">See all →</Link>}
      </div>
      {items === null ? <Skeletons /> : !items.length ? <p className="hb-none">No exam results yet.</p> : (
        <ul>
          {items.map((a) => (
            <li key={a.id}>
              <Link href={`/session?id=${a.id}`}>
                <span className="hb-doc"><Mark name="paper" size={28} /></span>
                <span>{a.title}</span>
                <b>{a.score}/{a.total_marks}</b>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
