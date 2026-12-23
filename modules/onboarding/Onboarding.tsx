"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Shell, { useMe } from "@/shell/Shell";
import ProfileFields, { type Draft } from "@/ui/ProfileFields";
import { supabase } from "@/lib/supabase";

function Onboarding() {
  const me = useMe();
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>({ level: me.level, group_name: me.group_name, subject_ids: me.subject_ids, daily_target: me.daily_target, exam_date: me.exam_date, avatar: me.avatar });
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState("");
  return (
    <>
      <h1 className="text-2xl font-bold">Set up your study plan</h1>
      <form className="card space-y-3" onSubmit={async (e) => {
        e.preventDefault();
        const { error } = await supabase.from("profiles").update({ ...draft, consent_at: new Date().toISOString() }).eq("id", me.id);
        if (error) setError(error.message);
        else router.replace("/");
      }}>
        <ProfileFields value={draft} onChange={setDraft} />
        <label className="flex items-start gap-2">
          <input type="checkbox" className="mt-1" required checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
          <span>I am 18 or older, or my parent or guardian agrees to me using this app.</span>
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn btn-primary w-full">Start studying</button>
      </form>
    </>
  );
}

export default function Page() {
  return <Shell><Onboarding /></Shell>;
}
