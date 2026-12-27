import { supabase } from "./supabase";

export type Subtopic = { id: string; name: string; position: number };
export type Topic = { id: string; name: string; position: number; subtopics?: Subtopic[] };
export type Chapter = { id: string; name: string; paper: number | null; position: number; in_syllabus?: boolean; nctb_ref?: string | null; topics: Topic[] };
export type Subject = { id: string; level: string; name: string; group_name: string | null; position: number; curriculum?: string; academic_year?: string | null; optional?: boolean; archived?: boolean; chapters: Chapter[] };

export async function loadTree(): Promise<Subject[]> {
  const { data, error } = await supabase.from("subjects").select("*, chapters(*, topics(*, subtopics(*)))").neq("curriculum", "trash").order("level").order("position").order("created_at");
  if (error) throw new Error(error.message);
  const byOrder = (a: any, b: any) => a.position - b.position || a.created_at.localeCompare(b.created_at);
  for (const s of data as any[]) {
    s.chapters.sort((a: any, b: any) => (a.paper ?? 0) - (b.paper ?? 0) || byOrder(a, b));
    for (const c of s.chapters) {
      c.topics.sort(byOrder);
      for (const t of c.topics) t.subtopics?.sort(byOrder);
    }
  }
  return data as Subject[];
}

export const chapterLabel = (c: Chapter) => (c.paper ? `Paper ${c.paper} · ${c.name}` : c.name);
