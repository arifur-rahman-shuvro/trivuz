export type Entry = { id: number; actor: string | null; action: "insert" | "update" | "delete"; target: string; target_id: string | null; detail: { name?: string; status?: string; was?: string; role?: string; edited?: boolean; suspended?: boolean; reason?: string; enabled?: string; note?: string } | null; at: string };

const THING: Record<string, string> = { subjects: "subject", chapters: "chapter", topics: "topic", questions: "question", exams: "exam", announcements: "announcement", feature_flags: "setting", profiles: "account", xp_rules: "XP rule", achievements: "badge", quest_templates: "mission", boss_templates: "boss battle", subtopics: "subtopic", study_notes: "note" };
const VERB = { insert: "added", update: "changed", delete: "deleted" };

/** One log row as a sentence without the actor's name. */
export function describe(e: Entry): string {
  const d = e.detail ?? {};
  const thing = THING[e.target] ?? e.target;
  if (e.target === "profiles") {
    if (d.role !== d.was) return `changed ${d.name}'s role from ${d.was} to ${d.role}`;
    return d.suspended ? `suspended ${d.name}: ${d.reason}` : `restored ${d.name}`;
  }
  if (e.target === "questions" && e.action === "update") {
    if (d.status !== d.was) return `moved a question from ${d.was} to ${d.status}`;
    return d.edited ? "edited a question" : `sent a question back: ${d.note}`;
  }
  if (e.target === "players") return `${{ hide: "hid from ranks", show: "put back on ranks", reset: "reset the name and picture of", dismiss: "dismissed reports about" }[e.action as string] ?? "handled"} ${d.name}`;
  if (e.target === "sources") return `renamed the source "${e.target_id}" to "${d.name}"`;
  if (e.target === "notification_rules") return `turned ${d.name} notifications ${String(d.enabled) === "true" ? "on" : "off"}`;
  if (e.target === "feature_flags") return `turned ${d.name} ${d.enabled === "true" ? "on" : "off"}`;
  return `${VERB[e.action]} ${/^[aeiou]/.test(thing) ? "an" : "a"} ${thing}${d.name ? ` "${d.name}"` : d.status ? ` (${d.status})` : ""}`;
}
