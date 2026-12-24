"use client";
import { useCallback, useEffect, useState } from "react";
import AdminShell from "@/shell/AdminShell";
import { supabase } from "@/lib/supabase";

const LABELS: Record<string, [string, string]> = {
  exams: ["Exams and mock tests", "Off: no new exam attempts can start."],
  daily_challenge: ["Daily challenge", "Off: the daily challenge cannot be opened."],
  arena: ["Arena matches", "Off: no new matches can start."],
  tournaments: ["Tournament registration", "Off: nobody can register. Running tournaments continue."],
};

function Settings() {
  const [flags, setFlags] = useState<{ key: string; enabled: boolean }[]>([]);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await supabase.from("feature_flags").select("*").order("key");
    if (error) setError(error.message);
    else setFlags(data);
  }, []);
  useEffect(() => { load(); }, [load]);
  return (
    <>
      <h1 className="text-2xl font-bold">Settings</h1>
      {error && <p className="error">{error}</p>}
      {flags.map((f) => (
        <label key={f.key} className="card flex items-center gap-3 cursor-pointer">
          <input type="checkbox" checked={f.enabled} onChange={async (e) => {
            const { error } = await supabase.from("feature_flags").update({ enabled: e.target.checked }).eq("key", f.key);
            setError(error?.message ?? "");
            load();
          }} />
          <span>{LABELS[f.key]?.[0] ?? f.key}<span className="muted block">{LABELS[f.key]?.[1]}</span></span>
        </label>
      ))}
    </>
  );
}

export default function Page() {
  return <AdminShell perm="admin"><Settings /></AdminShell>;
}
