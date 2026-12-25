import { supabase } from "./supabase";

export type Note = { id: string; chapter_id: string; title: string; body: string; published: boolean; where: string };

const KEY = "notes";
/** The last notes seen on this device, so they can be read without internet. */
export function savedNotes(): Note[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; }
}

export async function loadNotes(): Promise<Note[]> {
  const { data, error } = await supabase.from("study_notes").select("*, chapters(name, paper, subjects(name, level))").eq("published", true).order("title").limit(500);
  if (error) throw new Error(error.message);
  const notes = (data as any[]).map(({ chapters: c, ...n }) => ({ ...n, where: `${c.subjects.level} · ${c.subjects.name} · ${c.paper ? `Paper ${c.paper} · ` : ""}${c.name}` }));
  try { localStorage.setItem(KEY, JSON.stringify(notes)); } catch {}
  return notes;
}
