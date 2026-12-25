import type { Role } from "./roles.ts";
import type { Notify } from "./notify.ts";

export type Profile = {
  id: string; display_name: string; role: Role; suspended_at: string | null; title: string | null; frame: string | null; accessory: string | null; leaderboard: boolean; notify: Notify; suspended_reason: string | null;
  level: "SSC" | "HSC" | null; group_name: string | null; subject_ids: string[]; daily_target: number; exam_date: string | null; avatar: string | null;
  photo_path: string | null; show_avatar: boolean; consent_at: string | null; consent_by: "self" | "guardian" | null; guardian_name: string | null;
  optional_subject_id: string | null; weekly_target: number | null;
};
export const PROFILE_COLUMNS = "id,display_name,role,level,group_name,subject_ids,daily_target,exam_date,avatar,title,frame,accessory,leaderboard,notify,suspended_at,suspended_reason,photo_path,show_avatar,consent_at,consent_by,guardian_name,optional_subject_id,weekly_target";
export const AVATARS = ["🦊", "🐯", "🐼", "🦉", "🐬", "🚀", "⚡", "🌟"];

type Pickable = { id: string; level: string; group_name: string | null; optional?: boolean; archived?: boolean };

/** The subjects a student studies: the ones they picked, otherwise everything at their level and group.
    Old curriculum versions are left out, and an optional subject counts only for the student who chose it. */
export function mySubjects<T extends Pickable>(all: T[], p: Pick<Profile, "level" | "group_name" | "subject_ids"> & { optional_subject_id?: string | null }): T[] {
  const current = all.filter((s) => !s.archived);
  const picked = current.filter((s) => p.subject_ids.includes(s.id) || s.id === p.optional_subject_id);
  if (p.subject_ids.length && picked.length) return picked;
  if (!p.level) return current;
  return current.filter((s) => s.level === p.level && (!s.group_name || !p.group_name || s.group_name === p.group_name) && (!s.optional || s.id === p.optional_subject_id));
}

/** Days until the exam and how many new questions a day would cover what is left. Null without a future date. */
export function examPlan(examDate: string | null, today: string, unused: number) {
  if (!examDate) return null;
  const days = Math.round((Date.parse(examDate) - Date.parse(today)) / 86400000);
  return days < 0 ? null : { days, perDay: Math.ceil(unused / Math.max(1, days)) };
}

export const studyTime = (seconds: number) => (seconds < 3600 ? `${Math.round(seconds / 60)} min` : `${Math.floor(seconds / 3600)} h ${Math.round((seconds % 3600) / 60)} min`);
