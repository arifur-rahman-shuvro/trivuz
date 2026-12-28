"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useMe } from "@/shell/Shell";
import { mySubjects } from "@/lib/profile";
import { rpc } from "@/lib/supabase";
import { loadTree, type Subject } from "@/lib/curriculum";
import { subjectTopics } from "@/lib/useBank";
import type { Count } from "@/lib/stats";

export const LEVELS = ["easy", "medium", "hard"];

/** The student's question bank, and one way to start a test from any button. */
export function useStart() {
  const router = useRouter();
  const me = useMe();
  const [tree, setTree] = useState<Subject[] | null>(null);
  const [counts, setCounts] = useState<Count[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  useEffect(() => {
    Promise.all([loadTree(), rpc<Count[]>("qbank_counts")]).then(([t, c]) => { setTree(t); setCounts(c); }, (e) => setError(e.message));
  }, []);

  const subjects = tree ? mySubjects(tree.filter((s) => !s.archived), me) : [];
  const everything = subjects.flatMap(subjectTopics);
  const has = (ids: string[]) => counts.some((c) => c.total && ids.includes(c.topic_id));

  async function open(key: string, fn: () => Promise<string>) {
    setBusy(key);
    setError("");
    try {
      router.push(`/session?id=${await fn()}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy("");
    }
  }
  const create = (key: string, topics: string[], count: number, mode: "tutor" | "timed") =>
    open(key, () => rpc<string>("create_session", { p_topics: topics, p_filter: "all", p_difficulty: LEVELS, p_count: count, p_mode: mode }));

  return { me, subjects, everything, ready: has(everything), loaded: !!tree, has, busy, error, open, create };
}
