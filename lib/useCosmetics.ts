"use client";
import { useEffect, useState } from "react";
import { supabase } from "./supabase";
import type { Cosmetic } from "./xp";

let cache: Promise<Cosmetic[]> | null = null;
const load = () => (cache ??= Promise.resolve(supabase.from("cosmetics").select("key,kind,label,value,min_level,min_badges").order("position")).then(({ data, error }) => {
  if (error) cache = null;
  return (data ?? []) as Cosmetic[];
}));

export function useCosmetics() {
  const [list, setList] = useState<Cosmetic[]>([]);
  useEffect(() => { let live = true; load().then((c) => live && setList(c)); return () => { live = false; }; }, []);
  return list;
}
