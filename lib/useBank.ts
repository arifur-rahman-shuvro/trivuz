"use client";
import { useEffect, useState } from "react";
import { rpc } from "./supabase";
import { loadTree, type Subject } from "./curriculum";
import type { Count } from "./stats";

export function useBank() {
  const [data, setData] = useState<{ tree: Subject[]; counts: Count[] } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    Promise.all([loadTree(), rpc<Count[]>("qbank_counts")]).then(([tree, counts]) => setData({ tree, counts }), (e) => setError(e.message));
  }, []);
  return { data, error };
}

export const subjectTopics = (s: Subject) => s.chapters.flatMap((c) => c.topics.map((t) => t.id));
