"use client";
import Link from "next/link";
import { ActivityCard } from "@/ui/Activity";
import Announcements from "@/ui/Announcements";
import InstallCard from "@/ui/InstallCard";
import LevelCard from "@/ui/LevelCard";
import Icon from "@/ui/Icon";
import { HeaderArt, Mark, Sprig, TrophyArt } from "@/ui/BrightArt";
import { addDays, weekOf, type Analytics } from "@/lib/analytics";
import type { Step } from "@/lib/next";
import { stat, type Count } from "@/lib/stats";
import { studyTime, mySubjects, type Profile } from "@/lib/profile";
import { subjectTopics } from "@/lib/useBank";
import { chapterLabel, type Subject } from "@/lib/curriculum";
import { mastery } from "@/lib/xp";
import type { SessionRow } from "@/ui/SessionList";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

type Props = {
  me: Profile;
  dash: { today: string; today_answered: number; today_correct: number; total_answered: number; total_correct: number; total_checked: number; total_seconds: number; streak: number; week_answered: number } | null;
  rows: SessionRow[] | null;
  activity: Analytics | null;
  step: Step | null;
  error: string;
  done: number;
  extras: React.ReactNode;
  bank: { tree: Subject[]; counts: Count[] } | null;
  children: React.ReactNode;
};

function WeekCard({ data }: { data: Analytics }) {
  return (
    <section className="hb-card hb-week" aria-label="Calendar">
      <div className="hb-row justify-between">
        <h2><Mark name="calendar" size={20} /> Calendar</h2>
        <Link href="/progress#dates" className="hb-more">See all →</Link>
      </div>
      <ul>
        {DAYS.map((name, i) => {
          const day = addDays(weekOf(data.today), i), studied = data.rows.some((r) => r.day === day && r.n > 0);
          return (
            <li key={name} data-now={day === data.today ? "1" : undefined} data-done={studied ? "1" : undefined}>
              <span>{name}</span><b>{new Date(day).getUTCDate()}</b><i aria-hidden="true" /><span className="sr-only">{studied ? "studied" : "no study"}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function MasteryCard({ subjects, counts }: { subjects: Subject[]; counts: Count[] }) {
  const shown = subjects.filter((s) => stat(counts, subjectTopics(s)).total);
  if (!shown.length) return null;
  return (
    <section className="hb-card hb-mastery" aria-label="Mastery">
      <img src="/home/open-book.webp" alt="" aria-hidden="true" className="hb-openbook" />
      <h2><Mark name="star" size={20} /> Mastery</h2>
      {shown.map((s) => {
        const chapters = s.chapters.map((c) => {
          const x = stat(counts, c.topics.map((t) => t.id));
          return { c, total: x.total, right: x.attempted - x.incorrect, step: mastery(x.total, x.attempted, x.attempted - x.incorrect) };
        }).filter((x) => x.total);
        const all = stat(counts, subjectTopics(s));
        const percent = Math.round((100 * (all.attempted - all.incorrect)) / all.total);
        return (
          <details key={s.id}>
            <summary>
              <span className="hb-plus" aria-hidden="true" />
              <span className="hb-subject">
                <b>{s.level} · {s.name}</b>
                <span className="hb-bar" role="progressbar" aria-label={`${s.name} mastery`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><i style={{ width: `${percent}%` }} /></span>
                <span className="hb-count">{chapters.filter((x) => x.step === 4).length}/{chapters.length} chapters</span>
              </span>
            </summary>
            {chapters.map((x) => <div key={x.c.id} className="hb-chapter"><span>{chapterLabel(x.c)}</span><span>{x.right}/{x.total} right</span></div>)}
          </details>
        );
      })}
      <Link href="/rewards?tab=Skills" className="hb-more">By topic →</Link>
    </section>
  );
}

/** Home in the light theme. Same data and links as the dark view, in the blue illustrated look. */
export default function BrightHome({ me, dash, rows, activity, step, error, done, extras, bank, children }: Props) {
  const stats = [
    { key: "solved", label: "Solved", value: dash?.total_answered ?? "–", art: "bars" },
    { key: "accuracy", label: "Accuracy", value: dash?.total_checked ? Math.round((100 * dash.total_correct) / dash.total_checked) + "%" : "–", art: "trend" },
    { key: "time", label: "Study time", value: dash ? studyTime(dash.total_seconds) : "–", art: "glass" },
  ] as const;
  const week = dash && me.weekly_target ? Math.min(100, Math.round((100 * dash.week_answered) / me.weekly_target)) : 0;

  return (
    <div className="hb">
      <img src="/home/leaf-corner.webp" alt="" aria-hidden="true" className="hb-corner" />
      <header className="hb-hello">
        <HeaderArt />
        <h1>Hello, {me.display_name} <img src="/home/waving-hand.webp" alt="" aria-hidden="true" /></h1>
        <p>Let&rsquo;s learn something amazing today!</p>
      </header>
      {error && <p className="error">{error}</p>}
      <Announcements level={me.level} />

      {step ? (
        <section className="hb-card hb-next" aria-label="Next best action">
          <TrophyArt />
          <span className="hb-pill"><Icon name="bolt" size={14} /> Next best action</span>
          <h2>{step.title}</h2>
          <p><Mark name="solved" size={16} /> {step.why}</p>
          <Link href={step.href} className="hb-go"><span aria-hidden="true">▶</span> {step.label} <span aria-hidden="true">→</span></Link>
        </section>
      ) : !error && <div className="skeleton h-40" />}

      <div className="hb-stats">
        {stats.map((s) => (
          <div key={s.key} className={`hb-stat hb-${s.key}`}>
            <Mark name={s.key} size={30} />
            <div><span>{s.label}</span><b>{s.value}</b></div>
            <Mark name={s.art} size={30} className="hb-stat-art" />
          </div>
        ))}
      </div>

      <LevelCard bright />

      {activity && (
        <div className="hb-progress">
          <img src="/home/rocket.webp" alt="" aria-hidden="true" className="hb-rocket" />
          <ActivityCard data={activity} />
          <div className="hb-target" aria-hidden="true"><Sprig className="hb-s1" /><Sprig className="hb-s2" /><img src="/home/target.webp" alt="" /></div>
        </div>
      )}

      <div className="hb-pair">
        <section className="hb-navy hb-today" aria-label="Today">
          <img src="/home/calendar-glow.webp" alt="" aria-hidden="true" className="hb-cal" />
          <div className="hb-row justify-between"><h2>Today</h2><span className="hb-row"><Mark name="flame" size={16} /> {dash?.streak ?? 0}-day streak</span></div>
          <p><b>{dash?.today_answered ?? 0}</b> of {me.daily_target} questions{dash && dash.today_answered > 0 ? ` · ${dash.today_correct} correct` : ""}</p>
          <div className="hb-bar" role="progressbar" aria-label="Daily target" aria-valuemin={0} aria-valuemax={100} aria-valuenow={done}><i style={{ width: `${done}%` }} /></div>
          {done >= 100 && <p>Daily target reached</p>}
          {dash && me.weekly_target && (
            <>
              <p>This week: {dash.week_answered} of {me.weekly_target}{week >= 100 ? " · done" : ""}</p>
              <div className="hb-bar" role="progressbar" aria-label="Weekly target" aria-valuemin={0} aria-valuemax={100} aria-valuenow={week}><i style={{ width: `${week}%` }} /></div>
            </>
          )}
        </section>

        <section className="hb-card hb-recent" aria-label="Recent tests">
          <div className="hb-row justify-between"><h2>Recent tests</h2>{!!rows?.length && <Link href="/history" className="hb-more">See all →</Link>}</div>
          {rows && !rows.length && <p>No tests yet.</p>}
          <ul>
            {rows?.slice(0, 3).map((r) => (
              <li key={r.id}>
                <Link href={`/session?id=${r.id}`}>
                  <Mark name={r.mode === "tutor" ? "cap" : "stopwatch"} size={22} />
                  <span><span><b>{r.mode === "tutor" ? "Tutor" : "Timed"}</b> · {r.total} questions</span><small>{new Date(r.created_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true })}</small></span>
                  <em data-done={r.finished ? "1" : undefined}>{r.finished ? `${r.correct}/${r.total}` : "Resume"}</em>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="hb-pair">
        {activity && <WeekCard data={activity} />}
        {bank && <MasteryCard subjects={mySubjects(bank.tree, me)} counts={bank.counts} />}
      </div>

      <nav className="hb-quick" aria-label="Shortcuts">
        <Link href="/practice">Practice</Link>
        <Link href="/revise">Revision</Link>
        <Link href="/exams">Exams</Link>
      </nav>
      <div className="hb-extras">
        <InstallCard />
        {extras}
        {children}
      </div>
    </div>
  );
}
