"use client";
import Shell from "@/shell/Shell";
import Skeleton from "@/ui/Skeleton";
import { subjectTopics } from "@/lib/useBank";
import Back from "./Back";
import { useStart } from "./useStart";

function FullExam() {
  const { subjects, loaded, has, busy, error, create } = useStart();
  const levels = [...new Set(subjects.map((s) => s.level))];
  return (
    <div className="pp-sub">
      <Back title="Full Exam" />
      <p className="pp-note">50 questions from your whole syllabus, timed at one minute each. Answers are shown after you finish.</p>
      {error && <p className="error" role="alert">{error}</p>}
      {!loaded && !error && <Skeleton />}
      {loaded && !levels.length && <p className="pp-note">No subjects for your class yet.</p>}
      {levels.map((level) => {
        const mine = subjects.filter((s) => s.level === level);
        const ids = mine.flatMap(subjectTopics);
        return (
          <button key={level} className="pp-row" disabled={!!busy || !has(ids)} onClick={() => create(level, ids, 50, "timed")}>
            <img src="/practice/book.webp" alt="" aria-hidden="true" />
            <span><b>{busy === level ? "Starting…" : `Full ${level} exam`}</b><small>{has(ids) ? mine.map((s) => s.name).join(", ") : "No questions yet"}</small></span>
            <i aria-hidden="true">→</i>
          </button>
        );
      })}
    </div>
  );
}

export default function Page() {
  return <Shell><FullExam /></Shell>;
}
