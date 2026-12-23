"use client";
import { useEffect, useState } from "react";
import { loadTree, type Subject } from "@/lib/curriculum";
import { AVATARS, mySubjects, type Profile } from "@/lib/profile";

export type Draft = Pick<Profile, "level" | "group_name" | "subject_ids" | "daily_target" | "exam_date" | "avatar">;

/** Study details, used by onboarding and by the profile page. */
export default function ProfileFields({ value, onChange }: { value: Draft; onChange: (v: Draft) => void }) {
  const [tree, setTree] = useState<Subject[]>([]);
  useEffect(() => { loadTree().then(setTree, () => {}); }, []);
  const set = (patch: Partial<Draft>) => onChange({ ...value, ...patch });
  const options = mySubjects(tree, { ...value, subject_ids: [] });
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <label className="block">Class
          <select className="input" required value={value.level ?? ""} onChange={(e) => set({ level: (e.target.value || null) as Draft["level"], subject_ids: [] })}>
            <option value="">Choose…</option><option>SSC</option><option>HSC</option>
          </select>
        </label>
        <label className="block">Group
          <select className="input" value={value.group_name ?? ""} onChange={(e) => set({ group_name: e.target.value || null, subject_ids: [] })}>
            <option value="">Not sure</option><option>Science</option><option>Humanities</option><option>Business Studies</option>
          </select>
        </label>
      </div>
      {value.level && options.length > 0 && (
        <fieldset>
          <legend className="font-semibold">My subjects <span className="muted">(none ticked means all)</span></legend>
          {options.map((s) => (
            <label key={s.id} className="flex items-center gap-2 min-h-11">
              <input type="checkbox" checked={value.subject_ids.includes(s.id)} onChange={() => set({ subject_ids: value.subject_ids.includes(s.id) ? value.subject_ids.filter((x) => x !== s.id) : [...value.subject_ids, s.id] })} />{s.name}
            </label>
          ))}
        </fieldset>
      )}
      <div className="grid grid-cols-2 gap-2">
        <label className="block">Daily target
          <input className="input" type="number" min={5} max={200} required value={value.daily_target} onChange={(e) => set({ daily_target: Number(e.target.value) })} />
        </label>
        <label className="block">Exam date
          <input className="input" type="date" value={value.exam_date ?? ""} onChange={(e) => set({ exam_date: e.target.value || null })} />
        </label>
      </div>
      <fieldset>
        <legend className="font-semibold">Picture</legend>
        <div className="flex flex-wrap gap-2">
          {AVATARS.map((a) => <button type="button" key={a} className={`btn !px-0 w-11 text-xl ${value.avatar === a ? "chip-on" : ""}`} aria-pressed={value.avatar === a} aria-label={`Picture ${a}`} onClick={() => set({ avatar: value.avatar === a ? null : a })}>{a}</button>)}
        </div>
      </fieldset>
    </>
  );
}
