import { supabase } from "./supabase";

// Everything the content team made. Student accounts and answers are not included.
const TABLES = [["subjects", "id"], ["chapters", "id"], ["topics", "id"], ["subtopics", "id"], ["questions", "id"], ["question_versions", "id"], ["study_notes", "id"]] as const;

export async function contentBackup() {
  const out: Record<string, unknown[]> = {};
  for (const [table, order] of TABLES) {
    const rows: unknown[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from(table).select("*").order(order).range(from, from + 999);
      if (error) throw new Error(`${table}: ${error.message}`);
      rows.push(...data);
      if (data.length < 1000) break;
    }
    out[table] = rows;
  }
  return JSON.stringify({ made: new Date().toISOString(), ...out });
}
