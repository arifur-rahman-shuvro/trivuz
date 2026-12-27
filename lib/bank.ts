import { supabase } from "./supabase";
import type { Similar } from "./similar.ts";

type Row = { id: string; v: Omit<Similar, "id"> };

/** Every live question's text, a page at a time, for the near-duplicate check. */
export async function bankTexts(): Promise<Similar[]> {
  const all: Similar[] = [];
  for (let from = 0; from < 20000; from += 1000) {
    const { data, error } = await supabase.from("questions").select("id,v:question_versions!questions_current_version_id_fkey(stem,stimulus,statements,options)")
      .eq("removed", false).neq("status", "archived").order("id").range(from, from + 999);
    if (error) throw new Error(error.message);
    all.push(...(data as unknown as Row[]).map((r) => ({ id: r.id, ...r.v })));
    if (data.length < 1000) break;
  }
  return all;
}
