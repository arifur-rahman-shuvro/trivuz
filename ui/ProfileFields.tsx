"use client";
import { useEffect, useState } from "react";
import { loadTree, type Subject } from "@/lib/curriculum";
import { AVATARS, mySubjects, type Profile } from "@/lib/profile";
import { Glyph } from "./Icon";

export type Draft = Pick<Profile, "level" | "group_name" | "subject_ids" | "daily_target" | "exam_date" | "avatar" | "optional_subject_id" | "weekly_target">;

/** Study details, used by onboarding and by the profile page. */
export default function ProfileFields({ value, onChange, subjects = true }: { value: Draft; onChange: (v: Draft) => void; subjects?: boolean }) {
  const [tree, setTree] = useState<Subject[]>([]);
  useEffect(() => { loadTree().then(setTree, () => {}); }, []);
  const set = (patch: Partial<Draft>) => onChange({ ...value, ...patch });
  const options = mySubjects(tree, { ...value, subject_ids: [], optional_subject_id: null });
  const extra = tree.filter((s) => s.optional && !s.archived && s.level === value.level && (!s.group_name || !value.group_name || s.group_name === value.group_name));
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <label className="block">Class
          <select className="input" required value={value.level ?? ""} onChange={(e) => set({ level: (e.target.value || null) as Draft["level"], subject_ids: [], optional_subject_id: null })}>
            <option value="">Choose…</option><option>SSC</option><option>HSC</option>
          </select>
        </label>
        <label className="block">Group
          <select className="input" value={value.group_name ?? ""} onChange={(e) => set({ group_name: e.target.value || null, subject_ids: [] })}>
            <option value="">Not sure</option><option>Science</option><option>Humanities</option><option>Business Studies</option>
          </select>
        </label>
      </div>
      {subjects && value.level && options.length > 0 && (
        <fieldset className="pf-subjects">
          <legend className="font-semibold">My subjects <span className="muted">(none ticked means all)</span></legend>
          {options.map((s) => (
            <label key={s.id} className="flex items-center gap-2 min-h-11">
              <input type="checkbox" checked={value.subject_ids.includes(s.id)} onChange={() => set({ subject_ids: value.subject_ids.includes(s.id) ? value.subject_ids.filter((x) => x !== s.id) : [...value.subject_ids, s.id] })} />{s.name}
            </label>
          ))}
        </fieldset>
      )}
      {subjects && extra.length > 0 && (
        <label className="block">Optional (4th) subject
          <select className="input" value={value.optional_subject_id ?? ""} onChange={(e) => set({ optional_subject_id: e.target.value || null })}>
            <option value="">None</option>{extra.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
      )}
      <div className="grid grid-cols-2 gap-2">
        <label className="block">Daily target
          <input className="input" type="number" min={5} max={200} required value={value.daily_target} onChange={(e) => set({ daily_target: Number(e.target.value) })} />
        </label>
        <label className="block">Exam date
          <input className="input" type="date" value={value.exam_date ?? ""} onChange={(e) => set({ exam_date: e.target.value || null })} />
        </label>
      </div>
      <label className="block">Weekly target (optional)
        <input className="input" type="number" min={10} max={2000} value={value.weekly_target ?? ""} onChange={(e) => set({ weekly_target: e.target.value ? Number(e.target.value) : null })} />
      </label>
      <fieldset className="pf-picture">
        <legend className="font-semibold">Picture</legend>
        <div className="flex flex-wrap gap-2">
          {AVATARS.map((a) => <button type="button" key={a} className={`btn !px-0 w-11 text-xl ${value.avatar === a ? "chip-on" : ""}`} aria-pressed={value.avatar === a} aria-label={`Picture ${AVATARS.indexOf(a) + 1}`} onClick={() => set({ avatar: value.avatar === a ? null : a })}><Glyph g={a} size={26} /></button>)}
        </div>
      </fieldset>
    </>
  );
}
