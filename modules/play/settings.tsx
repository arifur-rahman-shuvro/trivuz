/* eslint-disable @next/next/no-img-element */
"use client";
import { useEffect, useState, type ReactNode } from "react";
import { useMe } from "@/shell/Shell";
import { FORMATS, type Format } from "@/lib/arena";
import { chapterLabel, loadTree, type Subject } from "@/lib/curriculum";
import { Glyph, PATHS } from "./parts";

const ROOM_FORMATS: Format[] = ["standard", "speed", "accuracy", "mixed"];

export function Field({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return <div className="pl-field"><span aria-hidden="true">{icon}</span>{children}</div>;
}

/** The settings a private room or a friend challenge is made with. */
export function useRoomSettings() {
  const me = useMe();
  const [tree, setTree] = useState<Subject[]>([]);
  const [format, setFormat] = useState<Format>("standard");
  const [total, setTotal] = useState(10);
  const [size, setSize] = useState(2);
  const [subject, setSubject] = useState("");
  const [chapter, setChapter] = useState("");
  useEffect(() => { loadTree().then(setTree, () => {}); }, []);
  const subjects = tree.filter((s) => !me.level || s.level === me.level);
  const picked = subjects.find((s) => s.id === subject);
  const fields = (
    <>
      <p className="tp-note">These settings are used for rooms and challenges. No rating or XP changes.</p>
      <Field icon={<img src="/compete/swords.webp" alt="" />}>
        <select aria-label="Battle style" value={format} onChange={(e) => setFormat(e.target.value as Format)}>
          {ROOM_FORMATS.map((f) => <option key={f} value={f}>{FORMATS[f][0]}</option>)}
        </select>
      </Field>
      <Field icon={<img src="/progress/stopwatch-speed.webp" alt="" />}>
        <select aria-label="Questions" value={total} onChange={(e) => setTotal(Number(e.target.value))}>{[5, 10, 15, 20].map((n) => <option key={n} value={n}>{n} questions</option>)}</select>
      </Field>
      <Field icon={<Glyph d={PATHS.people} size={22} />}>
        <select aria-label="Players" value={size} onChange={(e) => setSize(Number(e.target.value))}>{[2, 3, 4].map((n) => <option key={n} value={n}>{n} players</option>)}</select>
      </Field>
      <Field icon={<img src="/practice/book.webp" alt="" />}>
        <select aria-label="Subject" value={subject} onChange={(e) => { setSubject(e.target.value); setChapter(""); }}>
          <option value="">All subjects (mixed)</option>
          {subjects.map((s) => <option key={s.id} value={s.id}>{me.level ? s.name : `${s.level} ${s.name}`}</option>)}
        </select>
      </Field>
      {picked && (
        <Field icon={<img src="/practice/i-target.webp" alt="" />}>
          <select aria-label="Chapter" value={chapter} onChange={(e) => setChapter(e.target.value)}>
            <option value="">All chapters</option>
            {picked.chapters.map((c) => <option key={c.id} value={c.id}>{chapterLabel(c)}</option>)}
          </select>
        </Field>
      )}
    </>
  );
  const options = () => ({ p_format: format, p_kind: chapter ? "chapter" : subject ? "subject" : "mixed", p_scope: chapter || subject || null, p_total: total });
  return { fields, options, size };
}
