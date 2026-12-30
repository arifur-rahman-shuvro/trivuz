"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Shell, { useMe } from "@/shell/Shell";
import ProfileFields, { type Draft } from "@/ui/ProfileFields";
import ConsentFields, { type Consent } from "@/ui/ConsentFields";
import { supabase } from "@/lib/supabase";

function Onboarding() {
  const me = useMe();
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>({ level: me.level, group_name: me.group_name, subject_ids: me.subject_ids, daily_target: me.daily_target, exam_date: me.exam_date, avatar: me.avatar, optional_subject_id: me.optional_subject_id, weekly_target: me.weekly_target });
  const [consent, setConsent] = useState<Consent>({ consent_by: me.consent_by, guardian_name: me.guardian_name });
  const [error, setError] = useState("");
  return (
    <>
      <h1 className="text-2xl font-bold">Set up your study plan</h1>
      <form className="card space-y-3" onSubmit={async (e) => {
        e.preventDefault();
        const { error } = await supabase.from("profiles").update({ ...draft, ...consent }).eq("id", me.id);
        if (error) setError(error.message);
        else router.replace("/");
      }}>
        <ProfileFields value={draft} onChange={setDraft} subjects={false} />
        <ConsentFields value={consent} onChange={setConsent} />
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn btn-primary w-full">Start studying</button>
      </form>
    </>
  );
}

export default function Page() {
  return <Shell><Onboarding /></Shell>;
}
